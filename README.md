# FACULDADE GRAN
https://faculdade.grancursosonline.com.br/

## Projeto Disciplina Projeto Integrador
**Curso:** Sistemas para Internet  
**Tema:** Sistema de Controle de Estoque  
**Fase 2:** Construção dos artefatos no Backend e Frontend (v3.0.0)

API REST implementada em Node.js 24 com o módulo HTTP nativo e banco SQLite (node:sqlite). Sem dependências externas.

### Execução local
- Instale Node.js 24.
- Abra esta pasta no VS Code.
- Execute `npm start`. Acesse http://localhost:3000/ para abrir o sistema. O resumo da API está em /api.
- Se a pasta test da etapa anterior estiver disponível, execute `npm test` para verificar a API.

### Rotas REST
| Método | Caminho | Operação |
|---|---|---|
| GET | /api/produtos | Listar produtos |
| GET | /api/produtos/:id | Consultar produto |
| POST | /api/produtos | Cadastrar produto |
| PUT | /api/produtos/:id | Atualizar produto |
| DELETE | /api/produtos/:id | Excluir produto |
| GET | /api/fornecedores | Listar fornecedores |
| GET | /api/fornecedores/:id | Consultar fornecedor |
| POST | /api/fornecedores | Cadastrar fornecedor |
| PUT | /api/fornecedores/:id | Atualizar fornecedor |
| DELETE | /api/fornecedores/:id | Excluir fornecedor |
| GET | /api/associacoes | Listar vínculos |
| GET | /api/produtos/:id/fornecedores | Consultar fornecedores do produto |
| POST | /api/produtos/:id/fornecedores | Associar fornecedor (JSON: fornecedor_id) |
| DELETE | /api/produtos/:id/fornecedores/:fornecedorId | Desassociar |
| GET | /api/fornecedores/:id/produtos | Consultar produtos de um fornecedor |

Nas operações de cadastro e atualização, use Content-Type: application/json.
Exemplo de produto:
```json
{"nome":"Caneta","codigo_barras":"000123","descricao":"Exemplo de produto","quantidade":20,"categoria":"Papelaria","preco":3.50}
```
Exemplo de fornecedor (dados de demonstração):
```json
{"nome":"Fornecedor teste","cnpj":"12345678000195","endereco":"Rua Exemplo","telefone":"(00) 12345-6789","email":"teste@example.invalid","contato":"Pessoa fictícia"}
```
Exemplo de associação: `{"fornecedor_id":2}` — use um ID que exista e um produto que ainda não possua esse vínculo.

A API retorna 201 ao criar, 200 ao consultar/atualizar/excluir, 400 em validação inválida, 404 quando não encontrado e 409 em duplicidade.
Campos opcionais em produtos: código de barras, quantidade (padrão 0), preço, validade (AAAA-MM-DD) e imagem (texto contendo URL ou data URI). O preço foi incluído como opcional porque aparece nas instruções da etapa 2, mas não no protótipo inicial.

### Publicação em nuvem (exemplo: Render)
- Atualize o repositório GitHub com os arquivos desta pasta.
- Crie um Web Service de runtime Node, branch main.
- Build Command: `npm install --ignore-scripts`
- Start Command: `npm start`
- Health Check Path: `/health` (opcional).
- A aplicação utiliza a porta fornecida pela hospedagem e escuta no host 0.0.0.0.
- Copie a URL HTTPS real após o serviço ficar disponível.

### Três chamadas para comprovação
No Insomnia, usando o endereço HTTPS efetivamente publicado, crie três requisições GET:
1. /api/produtos
2. /api/fornecedores
3. /api/associacoes

Confira que todas retornam código HTTP 200 e JSON. A API inclui registros ilustrativos para demonstrar o funcionamento.
Inclua as três URLs completas e os métodos HTTP no PDF de entrega, depois da verificação real.

**Limites:** demonstração acadêmica sem autenticação, conforme o enunciado. Não inclua informações pessoais, dados reais ou senhas. SQLite em disco local é adequado a testes; em hospedagens gratuitas com disco temporário, registros criados podem ser perdidos em reinícios. O serviço pode demorar a responder depois de ficar ocioso.

### Frontend
Interface responsiva em HTML, CSS e JavaScript, servida pelo mesmo servidor Node.js e integrada à API REST por fetch, sem dependências externas.
- Produtos: cadastro, listagem, descrição, quantidade, categoria personalizada, validade e imagem opcional (até 500 KB).
- Fornecedores: cadastro, listagem e validação de CNPJ, telefone e e-mail.
- Vínculos: detalhes do produto, associação e desassociação de fornecedores.
- Mensagens de sucesso, duplicidade e validação retornadas pela API.
- O painel inicial usa a rota /; os endpoints /api/produtos, /api/fornecedores e /api/associacoes permanecem iguais.
- Teste local: npm start, abra a página inicial no navegador e use exclusivamente dados fictícios.
- Publicação: envie os sete arquivos da raiz ao GitHub. O Render pode republicar automaticamente; confira o status Live e abra a URL do serviço.
