'use strict';
const $=s=>document.querySelector(s);
const state={produtos:[],fornecedores:[],associacoes:[]};
const global=$('#global');
function msg(el,text='',error=false){el.textContent=text;el.classList.toggle('error',error);}
async function api(path,method='GET',data){
 const r=await fetch('/api'+path,{method,...(data===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
 const result=await r.json();if(!r.ok){const e=new Error(result.erro||'Erro na solicitação.');e.campos=result.campos;throw e;}return result;
}
function td(tr,val){let cell=document.createElement('td');cell.textContent=val??'—';tr.append(cell);return cell;}
function row(tbody,values){const tr=document.createElement('tr');for(const v of values)td(tr,v);tbody.append(tr);return tr;}
function empty(tbody,n,text){const tr=row(tbody,[text]);tr.firstChild.colSpan=n;tr.firstChild.className='empty';}
function btn(cell,text,fn,kind=''){const b=document.createElement('button');b.type='button';b.className='small '+kind;b.textContent=text;b.addEventListener('click',fn);cell.append(b);return b;}
function options(el,list,label){const old=el.value;el.replaceChildren(new Option(label,''),...list.map(x=>new Option(x.nome,String(x.id))));if(list.some(x=>String(x.id)===old))el.value=old;}
function cnpj(v){return /^\d{14}$/.test(v)?v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5'):v;}
function render(){
 const {produtos:p,fornecedores:f,associacoes:a}=state;
 $('#countP').textContent=p.length;$('#countF').textContent=f.length;$('#countA').textContent=a.length;
 const recent=$('#recent'),pl=$('#productList'),fl=$('#supplierList');recent.replaceChildren();pl.replaceChildren();fl.replaceChildren();
 if(!p.length){empty(recent,3,'Nenhum produto cadastrado.');empty(pl,5,'Nenhum produto cadastrado.');}
 for(const x of p){const tr=row(pl,[x.nome,x.codigo_barras,x.categoria,x.quantidade]);btn(td(tr,''),'Associar',()=>{go('vinculos');$('#selectProduct').value=String(x.id);detail();});}
 for(const x of p.slice(-5).reverse())row(recent,[x.nome,x.categoria,x.quantidade]);
 if(!f.length)empty(fl,4,'Nenhum fornecedor cadastrado.');
 for(const x of f)row(fl,[x.nome,cnpj(x.cnpj),x.email,x.contato]);
 options($('#selectProduct'),p,'Selecione um produto');options($('#selectSupplier'),f,'Selecione um fornecedor');detail();
}
async function refresh(){
 try{const values=await Promise.all(['produtos','fornecedores','associacoes'].map(x=>api('/'+x)));[state.produtos,state.fornecedores,state.associacoes]=values;render();msg(global);$('#status').textContent='API conectada';$('#status').classList.remove('off');}
 catch(e){$('#status').textContent='API indisponível';$('#status').classList.add('off');msg(global,'Não foi possível carregar os dados. Aguarde e clique em Atualizar ou recarregue a página.',true);}
}
const names={inicio:'Visão geral',produtos:'Produtos',fornecedores:'Fornecedores',vinculos:'Associações'};
function go(page){document.querySelectorAll('.page').forEach(x=>x.hidden=x.id!==page);document.querySelectorAll('.nav').forEach(x=>{x.classList.toggle('active',x.dataset.page===page);if(x.dataset.page===page)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});$('#heading').textContent=names[page];if(page==='vinculos')detail();window.scrollTo(0,0);}
document.querySelectorAll('[data-page],[data-go]').forEach(x=>x.addEventListener('click',()=>go(x.dataset.page||x.dataset.go)));
function fieldError(form,key,value){const small=form.querySelector('[data-error="'+key+'"]');if(small){small.textContent=value;form.elements.namedItem(key)?.setAttribute('aria-invalid','true');}}
function clear(form){form.querySelectorAll('[data-error]').forEach(x=>x.textContent='');form.querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'));msg(form.querySelector('.feedback'));}
function failure(form,e){for(const [k,v] of Object.entries(e.campos||{}))fieldError(form,k,v);msg(form.querySelector('.feedback'),e.message||'Não foi possível concluir.',true);}
function validated(form){let valid=true;for(const el of form.querySelectorAll('[required]'))if(!el.value.trim()||!el.validity.valid){fieldError(form,el.name,el.value?'Informe um valor válido.':'Campo obrigatório.');valid=false;}return valid;}
function busy(form,yes){form.querySelector('button[type=submit]').disabled=yes;}
function readFile(file){return new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=()=>reject(new Error('Não foi possível ler a imagem.'));fr.readAsDataURL(file);});}
const pf=$('#productForm'),sf=$('#supplierForm'),lf=$('#linkForm');
pf.elements.categoria.addEventListener('change',()=>{$('#otherField').hidden=pf.elements.categoria.value!=='Outro';pf.elements.categoria_outro.required=!$('#otherField').hidden;});
for(const f of [pf,sf])f.addEventListener('reset',()=>{clear(f);if(f===pf){$('#otherField').hidden=true;pf.elements.categoria_outro.required=false;}});
pf.addEventListener('submit',async e=>{
 e.preventDefault();clear(pf);if(!validated(pf)){msg(pf.querySelector('.feedback'),'Confira os campos destacados.',true);return;}
 const d=Object.fromEntries(new FormData(pf));const file=d.imagem;delete d.imagem;
 d.categoria=d.categoria==='Outro'?d.categoria_outro.trim():d.categoria;delete d.categoria_outro;
 if(d.codigo_barras&&!/^\d+$/.test(d.codigo_barras)){fieldError(pf,'codigo_barras','Informe somente números.');return;}
 d.quantidade=d.quantidade===''?0:Number(d.quantidade);if(!Number.isSafeInteger(d.quantidade)||d.quantidade<0){fieldError(pf,'quantidade','Informe um inteiro não negativo.');return;}
 if(file&&file.size&&(file.size>500*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))){fieldError(pf,'imagem','Selecione PNG, JPG ou WEBP de até 500 KB.');return;}
 busy(pf,true);try{if(file&&file.size)d.imagem=await readFile(file);const r=await api('/produtos','POST',d);pf.reset();msg(pf.querySelector('.feedback'),r.mensagem);await refresh();}catch(err){failure(pf,err);}finally{busy(pf,false);}
});
sf.elements.cnpj.addEventListener('input',e=>{const n=e.target.value.replace(/\D/g,'').slice(0,14);e.target.value=n.slice(0,2)+(n.length>2?'.'+n.slice(2,5):'')+(n.length>5?'.'+n.slice(5,8):'')+(n.length>8?'/'+n.slice(8,12):'')+(n.length>12?'-'+n.slice(12):'');});
sf.elements.telefone.addEventListener('input',e=>{const n=e.target.value.replace(/\D/g,'').slice(0,11);e.target.value=n.length<=2?n:'('+n.slice(0,2)+') '+n.slice(2,n.length>10?7:6)+(n.length>(n.length>10?7:6)?'-'+n.slice(n.length>10?7:6):'');});
sf.addEventListener('submit',async e=>{e.preventDefault();clear(sf);if(!validated(sf)){msg(sf.querySelector('.feedback'),'Confira os campos destacados.',true);return;}busy(sf,true);try{const r=await api('/fornecedores','POST',Object.fromEntries(new FormData(sf)));sf.reset();msg(sf.querySelector('.feedback'),r.mensagem);await refresh();}catch(err){failure(sf,err);}finally{busy(sf,false);}});
function detail(){
 const id=Number($('#selectProduct').value),p=state.produtos.find(x=>x.id===id),box=$('#details'),list=$('#associationList');
 box.replaceChildren();box.hidden=!p;list.replaceChildren();lf.querySelector('button').disabled=!p;
 if(!p){empty(list,3,'Selecione um produto para visualizar os fornecedores.');return;}
 if(p.imagem&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.imagem)){const im=document.createElement('img');im.src=p.imagem;im.alt='Imagem do produto';box.append(im);}
 const info=document.createElement('div');for(const [label,val] of [['Nome',p.nome],['Código de barras',p.codigo_barras],['Descrição',p.descricao]]){const q=document.createElement('p');const bold=document.createElement('strong');bold.textContent=label+': ';q.append(bold,document.createTextNode(val||'—'));info.append(q);}box.append(info);
 const links=state.associacoes.filter(a=>a.produto_id===id);if(!links.length)empty(list,3,'Nenhum fornecedor associado.');
 for(const a of links){const f=state.fornecedores.find(x=>x.id===a.fornecedor_id);if(!f)continue;const tr=row(list,[f.nome,cnpj(f.cnpj)]);btn(td(tr,''),'Desassociar',async e=>{const b=e.currentTarget;b.disabled=true;try{const r=await api('/produtos/'+id+'/fornecedores/'+f.id,'DELETE');msg(lf.querySelector('.feedback'),r.mensagem);await refresh();}catch(err){msg(lf.querySelector('.feedback'),err.message,true);b.disabled=false;}},'remove');}
}
$('#selectProduct').addEventListener('change',()=>{msg(lf.querySelector('.feedback'));detail();});
lf.addEventListener('submit',async e=>{e.preventDefault();const id=Number($('#selectProduct').value),fid=Number($('#selectSupplier').value);if(!id||!fid){msg(lf.querySelector('.feedback'),'Selecione o produto e o fornecedor.',true);return;}busy(lf,true);try{const r=await api('/produtos/'+id+'/fornecedores','POST',{fornecedor_id:fid});msg(lf.querySelector('.feedback'),r.mensagem);await refresh();}catch(err){msg(lf.querySelector('.feedback'),err.message,true);}finally{busy(lf,false);}});
$('#reloadProducts').onclick=refresh;$('#reloadSuppliers').onclick=refresh;refresh();
