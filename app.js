const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function createApp(filename = process.env.DB_PATH || 'estoque.sqlite') {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS produtos(id INTEGER PRIMARY KEY, nome TEXT NOT NULL, codigo_barras TEXT UNIQUE, descricao TEXT NOT NULL, quantidade INTEGER NOT NULL DEFAULT 0 CHECK(quantidade>=0), categoria TEXT NOT NULL, preco REAL CHECK(preco>=0), validade TEXT, imagem TEXT);
    CREATE TABLE IF NOT EXISTS fornecedores(id INTEGER PRIMARY KEY, nome TEXT NOT NULL, cnpj TEXT UNIQUE NOT NULL, endereco TEXT NOT NULL, telefone TEXT NOT NULL, email TEXT NOT NULL, contato TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS associacoes(produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE, fornecedor_id INTEGER NOT NULL REFERENCES fornecedores(id) ON DELETE CASCADE, PRIMARY KEY(produto_id,fornecedor_id));
  `);
  // Dados ilustrativos, para que as três chamadas GET possam ser verificadas num ambiente reiniciado.
  if (!db.prepare("SELECT id FROM produtos LIMIT 1").get() && !db.prepare("SELECT id FROM fornecedores LIMIT 1").get()) {
    db.exec("INSERT INTO produtos(nome,codigo_barras,descricao,quantidade,categoria,preco) VALUES('Caderno de demonstração','9990000000001','Amostra acadêmica',10,'Papelaria',9.90); INSERT INTO fornecedores(nome,cnpj,endereco,telefone,email,contato) VALUES('Fornecedor de demonstração','99000000000159','Endereço ilustrativo','(00) 0000-0000','demo@example.invalid','Contato de demonstração'); INSERT INTO associacoes VALUES(1,1);");
  }
  const fail = (status,message,campos) => { throw Object.assign(new Error(message),{status,campos}); };
  const required = (obj,key,errors) => { const value=obj[key]; if(typeof value!=='string'||!value.trim()) {errors[key]='Campo obrigatório.'; return '';} return value.trim(); };
  const optional = (obj,key,errors) => { const value=obj[key]; if(value==null||value==='')return null; if(typeof value!=='string'){errors[key]='Informe um texto.';return null;}return value.trim()||null; };
  function cnpjValid(s) {
    if(!/^\d{14}$/.test(s)||/^(\d)\1{13}$/.test(s))return false;
    const digit=(part,weights)=>{const n=part.split('').reduce((s,d,i)=>s+Number(d)*weights[i],0)%11;return n<2?0:11-n;};
    return Number(s[12])===digit(s.slice(0,12),[5,4,3,2,9,8,7,6,5,4,3,2]) && Number(s[13])===digit(s.slice(0,13),[6,5,4,3,2,9,8,7,6,5,4,3,2]);
  }
  const cfg={
    produtos:{fields:['nome','codigo_barras','descricao','quantidade','categoria','preco','validade','imagem'], noun:'Produto', unique:'codigo_barras', duplicate:'Produto com este código de barras já está cadastrado!'},
    fornecedores:{fields:['nome','cnpj','endereco','telefone','email','contato'], noun:'Fornecedor', unique:'cnpj', duplicate:'Fornecedor com esse CNPJ já está cadastrado!'}
  };
  function validate(table,v) {
    if(!v||typeof v!=='object'||Array.isArray(v))fail(400,'Envie um objeto JSON.');
    const e={}, out={};
    out.nome=required(v,'nome',e);
    if(table==='fornecedores'){
      out.cnpj=required(v,'cnpj',e).replace(/[.\/-]/g,'');
      if(!cnpjValid(out.cnpj))e.cnpj='CNPJ inválido.';
      out.endereco=required(v,'endereco',e);out.telefone=required(v,'telefone',e);out.email=required(v,'email',e);out.contato=required(v,'contato',e);
      if(!/^\d{10,11}$/.test(out.telefone.replace(/[()\s-]/g,''))) e.telefone='Telefone inválido.';
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))e.email='E-mail inválido.';
    }else{
      out.codigo_barras=optional(v,'codigo_barras',e);if(out.codigo_barras&&!/^\d+$/.test(out.codigo_barras))e.codigo_barras='Informe somente números.';
      out.descricao=required(v,'descricao',e);out.categoria=required(v,'categoria',e);
      out.quantidade=v.quantidade??0;if(!Number.isSafeInteger(out.quantidade)||out.quantidade<0)e.quantidade='Informe um inteiro não negativo.';
      out.preco=v.preco??null;if(out.preco!==null&&(typeof out.preco!=='number'||!Number.isFinite(out.preco)||out.preco<0))e.preco='Informe um preço não negativo.';
      out.validade=optional(v,'validade',e);if(out.validade&&(!/^\d{4}-\d{2}-\d{2}$/.test(out.validade)||Number.isNaN(Date.parse(out.validade))||new Date(out.validade).toISOString().slice(0,10)!==out.validade))e.validade='Use uma data válida no formato AAAA-MM-DD.';
      out.imagem=optional(v,'imagem',e);
    }
    if(Object.keys(e).length)fail(400,'Informações inválidas.',e);
    return out;
  }
  function item(table,id) {
    const o=db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id);
    if(!o)fail(404,cfg[table].noun+' não encontrado.');return o;
  }
  function send(res,code,data,extra={}) {
    res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store',...extra});
    res.end(code===204?'':JSON.stringify(data));
  }
  async function body(req) {
    let chunks=[],size=0;
    for await(const chunk of req){size+=chunk.length;if(size>1024*1024)fail(413,'Corpo muito grande.');chunks.push(chunk);}
    try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{fail(400,'JSON inválido.');}
  }
  const server=http.createServer(async(req,res)=>{
    try{
      const method=req.method,p=new URL(req.url,'http://localhost').pathname.replace(/\/+$/,'')||'/';
      if(method==='OPTIONS')return send(res,204);
      const assets={'/':['index.html','text/html; charset=utf-8'],'/sistema':['index.html','text/html; charset=utf-8'],'/index.html':['index.html','text/html; charset=utf-8'],'/styles.css':['styles.css','text/css; charset=utf-8'],'/frontend.js':['frontend.js','text/javascript; charset=utf-8']};
      if(method==='GET'&&Object.hasOwn(assets,p)){
        const [file,type]=assets[p];
        const data=fs.readFileSync(path.join(__dirname,file));
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(data);
      }
      if(p==='/api'&&method==='GET')return send(res,200,{projeto:'Controle de estoque - Faculdade Gran',rotas:['/api/produtos','/api/fornecedores','/api/associacoes'],aviso:'Demonstração acadêmica pública. Use apenas dados fictícios.'});
      if(p==='/health'&&method==='GET')return send(res,200,{status:'ok'});
      let m=p.match(/^\/api\/(produtos|fornecedores)(?:\/(\d+))?$/);
      if(m){
        const t=m[1],id=m[2]?Number(m[2]):null,c=cfg[t];
        if(method==='GET')return send(res,200,id?item(t,id):db.prepare(`SELECT * FROM ${t} ORDER BY id`).all());
        if((method==='POST'&&!id)||(method==='PUT'&&id)){
          if(id)item(t,id);
          const data=validate(t,await body(req)),val=data[c.unique];
          if(val&&db.prepare(`SELECT id FROM ${t} WHERE ${c.unique}=? AND id<>?`).get(val,id||0))fail(409,c.duplicate);
          const args=c.fields.map(k=>data[k]);
          if(id){db.prepare(`UPDATE ${t} SET ${c.fields.map(k=>k+'=?').join(',')} WHERE id=?`).run(...args,id);return send(res,200,{mensagem:c.noun+' atualizado com sucesso!',dados:item(t,id)});}
          const newId=Number(db.prepare(`INSERT INTO ${t}(${c.fields.join(',')}) VALUES(${args.map(()=>'?').join(',')})`).run(...args).lastInsertRowid);
          return send(res,201,{mensagem:c.noun+' cadastrado com sucesso!',dados:item(t,newId)},{Location:`/api/${t}/${newId}`});
        }
        if(method==='DELETE'&&id){item(t,id);db.prepare(`DELETE FROM ${t} WHERE id=?`).run(id);return send(res,200,{mensagem:c.noun+' excluído com sucesso!'});}
        fail(405,'Método não permitido.');
      }
      m=p.match(/^\/api\/produtos\/(\d+)\/fornecedores(?:\/(\d+))?$/);
      if(m){
        const produto=Number(m[1]),fornecedor=m[2]?Number(m[2]):null;
        item('produtos',produto);
        if(method==='GET'&&!fornecedor)return send(res,200,db.prepare('SELECT f.* FROM fornecedores f JOIN associacoes a ON a.fornecedor_id=f.id WHERE a.produto_id=? ORDER BY f.id').all(produto));
        if(method==='POST'&&!fornecedor){
          const v=await body(req);if(!Number.isSafeInteger(v?.fornecedor_id)||v.fornecedor_id<1)fail(400,'Informe fornecedor_id inteiro positivo.');
          item('fornecedores',v.fornecedor_id);
          if(db.prepare('SELECT 1 FROM associacoes WHERE produto_id=? AND fornecedor_id=?').get(produto,v.fornecedor_id))fail(409,'Fornecedor já está associado a este produto!');
          db.prepare('INSERT INTO associacoes VALUES(?,?)').run(produto,v.fornecedor_id);
          return send(res,201,{mensagem:'Fornecedor associado com sucesso ao produto!',produto_id:produto,fornecedor_id:v.fornecedor_id});
        }
        if(method==='DELETE'&&fornecedor){if(!db.prepare('DELETE FROM associacoes WHERE produto_id=? AND fornecedor_id=?').run(produto,fornecedor).changes)fail(404,'Associação não encontrada.');return send(res,200,{mensagem:'Fornecedor desassociado com sucesso!'});}
        fail(405,'Método não permitido.');
      }
      m=p.match(/^\/api\/fornecedores\/(\d+)\/produtos$/);
      if(m&&method==='GET'){const id=Number(m[1]);item('fornecedores',id);return send(res,200,db.prepare('SELECT p.* FROM produtos p JOIN associacoes a ON a.produto_id=p.id WHERE a.fornecedor_id=? ORDER BY p.id').all(id));}
      if(p==='/api/associacoes'&&method==='GET')return send(res,200,db.prepare('SELECT a.produto_id,a.fornecedor_id,p.nome AS produto,f.nome AS fornecedor FROM associacoes a JOIN produtos p ON p.id=a.produto_id JOIN fornecedores f ON f.id=a.fornecedor_id ORDER BY a.produto_id,a.fornecedor_id').all());
      fail(404,'Rota não encontrada.');
    }catch(e){if(!res.headersSent)send(res,e.status||500,{erro:e.status?e.message:'Erro interno.',...(e.campos?{campos:e.campos}:{})});else res.end();}
  });
  server.once('close',()=>db.close());
  return server;
}
if(require.main===module){const port=Number(process.env.PORT||3000);createApp().listen(port,'0.0.0.0',()=>console.log('API disponível na porta '+port));}
module.exports={createApp};
