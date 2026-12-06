/**
 * Controla a interface, eventos e consumo da API do CurióGestão.
 * Camada: frontend. Dados externos são inseridos com textContent, nunca com innerHTML.
 */
const $ = (s, root=document) => root.querySelector(s);
const state = { token: localStorage.getItem('curiogestao_token'), user: null, aves: [] };
const labels = {MACHO:'Macho',FEMEA:'Fêmea',NAO_INFORMADO:'Não informado',ATIVO:'Ativo',TRANSFERIDO:'Transferido',FALECIDO:'Falecido',FUGIU:'Fugiu',IBAMA:'IBAMA',PERSONALIZADA:'Personalizada',CRIATORIO:'Criatório',TERCEIROS:'Terceiros',DESCONHECIDA:'Desconhecida',TRANSFERENCIA:'Transferência',FALECIMENTO:'Falecimento',FUGA:'Fuga'};

/** Executa fetch autenticado e converte erros HTTP em mensagens compreensíveis. */
async function api(url, options={}) {
  const headers = {...(options.headers||{})};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (options.body) headers['Content-Type'] = 'application/json';
  const response = await fetch(url, {...options, headers});
  if (response.status === 204) return null;
  const data = await response.json().catch(()=>({erro:'Resposta inválida do servidor.'}));
  if (!response.ok) throw new Error(data.erro || `Erro HTTP ${response.status}`);
  return data;
}
function setMessage(element, message, isError=false) { element.textContent = message || ''; element.classList.toggle('error', isError); }
function addCell(row, value) { const td=document.createElement('td'); td.textContent=value ?? '—'; row.append(td); return td; }
function makeTable(headers, rows) {
  const table=document.createElement('table'); table.className='data-table';
  const thead=document.createElement('thead'), trh=document.createElement('tr');
  headers.forEach(h=>{const th=document.createElement('th');th.textContent=h;trh.append(th);});thead.append(trh);table.append(thead);
  const tbody=document.createElement('tbody'); rows.forEach(row=>tbody.append(row));table.append(tbody);return table;
}

function emptyState(container, message) {
  const p = document.createElement('p');
  p.className = 'empty';
  p.textContent = message;
  container.replaceChildren(p);
}

/**
 * Exibe um estado de erro quando não é possível carregar os dados.
 * Diferencia falhas da API de uma consulta sem registros.
 */
function errorState(container, message) {
  const p = document.createElement('p');
  p.className = 'empty error-state';
  p.textContent = message;
  container.replaceChildren(p);
}
function showApp(user) { state.user=user; $('#login-view').classList.add('hidden');$('#app-view').classList.remove('hidden');$('#user-label').textContent=`${user.nome} · ${user.papel}`;$('#movement-form').classList.toggle('hidden',user.papel!=='ADMIN'); }
function logout() { localStorage.removeItem('curiogestao_token');state.token=null;state.user=null;$('#app-view').classList.add('hidden');$('#login-view').classList.remove('hidden'); }

$('#login-form').addEventListener('submit', async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type="submit"]');if(button.disabled)return;button.disabled=true;button.textContent='Entrando...';setMessage($('#login-message'),'');
  try{const result=await api('/api/auth/login',{method:'POST',body:JSON.stringify({email:form.email.value,senha:form.senha.value})});state.token=result.token;localStorage.setItem('curiogestao_token',result.token);showApp(result.usuario);await loadDashboard();}
  catch(error){setMessage($('#login-message'),error.message,true);}finally{button.disabled=false;button.textContent='Entrar';}
});
$('#logout-button').addEventListener('click',logout);

function navigate(page){document.querySelectorAll('.page').forEach(el=>el.classList.add('hidden'));$(`#page-${page}`).classList.remove('hidden');document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page===page));const titles={dashboard:'Visão geral',aves:'Aves',reproducoes:'Reprodução',movimentacoes:'Movimentações'};$('#page-title').textContent=titles[page];if(page==='aves')loadAves();if(page==='reproducoes')loadReproductions();if(page==='movimentacoes')loadMovements();}
document.querySelectorAll('.nav-link').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.page)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.go)));

async function loadDashboard(){
  const list=$('#dashboard-list');list.textContent='Carregando dados...';
  try{const [stats,result]=await Promise.all([api('/api/aves/indicadores'),api('/api/aves')]);$('#stat-total').textContent=stats.total_ativas??0;$('#stat-males').textContent=stats.machos??0;$('#stat-females').textContent=stats.femeas??0;$('#stat-born').textContent=stats.nascidas_no_criatorio??0;state.aves=result.dados;
    const rows=result.dados.slice(0,6).map(a=>{const tr=document.createElement('tr');addCell(tr,a.nome);addCell(tr,a.anilha);addCell(tr,labels[a.sexo]||a.sexo);addCell(tr,labels[a.status]||a.status);return tr;});
    if(!rows.length)emptyState(list,'Nenhuma ave cadastrada ainda.');else list.replaceChildren(makeTable(['Nome','Anilha','Sexo','Situação'],rows));
  }catch(e){errorState(list,`Não foi possível carregar os indicadores: ${e.message}`);}
}

const birdWrap=$('#bird-form-wrap'),birdForm=$('#bird-form');
function syncBirthRequired(){birdForm.elements.namedItem('data_nascimento').required=birdForm.elements.namedItem('origem').value==='CRIATORIO';}
birdForm.elements.namedItem('origem').addEventListener('change',syncBirthRequired);
$('#new-bird-button').addEventListener('click',()=>{birdForm.reset();birdForm.elements.namedItem('id').value='';syncBirthRequired();birdWrap.classList.remove('hidden');fillParentOptions();});
$('#cancel-bird').addEventListener('click',()=>birdWrap.classList.add('hidden'));
function fillSelect(select, aves, placeholder){const old=select.value;select.replaceChildren();const first=document.createElement('option');first.value='';first.textContent=placeholder;select.append(first);aves.forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.anilha?`${a.nome} (${a.anilha})`:a.nome;select.append(o);});if(old)select.value=old;}
function fillParentOptions(){const available=state.aves;fillSelect(birdForm.pai_id,available.filter(a=>a.sexo==='MACHO'),'Não informado');fillSelect(birdForm.mae_id,available.filter(a=>a.sexo==='FEMEA'),'Não informado');}
async function loadAves(){const stateEl=$('#birds-state'),table=$('#birds-table');stateEl.textContent='Carregando aves...';table.replaceChildren();try{const result=await api('/api/aves');state.aves=result.dados;fillParentOptions();fillSelect($('#reproduction-form').macho_id,state.aves.filter(a=>a.sexo==='MACHO'&&a.status==='ATIVO'&&a.pertence_plantel),'Selecione o macho');fillSelect($('#reproduction-form').femea_id,state.aves.filter(a=>a.sexo==='FEMEA'&&a.status==='ATIVO'&&a.pertence_plantel),'Selecione a fêmea');fillSelect($('#movement-form').ave_id,state.aves.filter(a=>a.status==='ATIVO'&&a.pertence_plantel),'Selecione a ave');stateEl.textContent=result.dados.length?`${result.dados.length} ave(s) cadastrada(s).`:'';if(!result.dados.length){emptyState(table,'Nenhuma ave cadastrada. Utilize “Nova ave” para começar.');return;}
 const rows=result.dados.map(a=>{const tr=document.createElement('tr');addCell(tr,a.nome);addCell(tr,a.apelido);addCell(tr,a.anilha);addCell(tr,labels[a.sexo]||a.sexo);addCell(tr,a.data_nascimento);addCell(tr,a.nome_pai);addCell(tr,a.nome_mae);addCell(tr,a.pertence_plantel?'Sim':'Ancestral externo');addCell(tr,labels[a.status]||a.status);const td=document.createElement('td'),actions=document.createElement('div');actions.className='table-actions';const edit=document.createElement('button');edit.className='small-btn';edit.textContent='Editar';edit.addEventListener('click',()=>editBird(a));const tree=document.createElement('button');tree.className='small-btn';tree.textContent='Genealogia';tree.addEventListener('click',()=>showGenealogy(a.id));const del=document.createElement('button');del.className='small-btn danger';del.textContent='Excluir';del.addEventListener('click',()=>deleteBird(a.id));actions.append(edit,tree);if(state.user?.papel==='ADMIN')actions.append(del);td.append(actions);tr.append(td);return tr;});table.replaceChildren(makeTable(['Nome','Apelido','Anilha','Sexo','Nascimento','Pai','Mãe','No plantel','Situação','Ações'],rows));
 }catch(e){stateEl.textContent=`Erro ao carregar: ${e.message}`;}}
function editBird(a){birdForm.reset();birdForm.elements.namedItem('id').value=a.id;for(const [key,value] of Object.entries(a)){if(birdForm.elements[key])birdForm.elements[key].value=value??'';}fillParentOptions();syncBirthRequired();birdForm.elements.namedItem('pertence_plantel').checked=Boolean(a.pertence_plantel);birdForm.pai_id.value=a.pai_id||'';birdForm.mae_id.value=a.mae_id||'';birdWrap.classList.remove('hidden');birdWrap.scrollIntoView({behavior:'smooth',block:'center'});}
birdForm.addEventListener('submit',async event=>{event.preventDefault();const button=birdForm.querySelector('button[type="submit"]');if(button.disabled)return;button.disabled=true;button.textContent='Salvando...';const id=birdForm.elements.namedItem('id').value;const data=Object.fromEntries(new FormData(birdForm).entries());delete data.id;data.pertence_plantel=birdForm.elements.namedItem('pertence_plantel').checked;for(const key of ['pai_id','mae_id'])data[key]=data[key]||null;try{await api(id?`/api/aves/${id}`:'/api/aves',{method:id?'PUT':'POST',body:JSON.stringify(data)});birdWrap.classList.add('hidden');setMessage($('#global-message'),'Ave salva com sucesso.');await loadAves();await loadDashboard();}catch(e){setMessage($('#global-message'),e.message,true);}finally{button.disabled=false;button.textContent='Salvar ave';}});
async function deleteBird(id){if(!confirm('Deseja realmente excluir esta ave? Registros relacionados impedem a exclusão.'))return;try{await api(`/api/aves/${id}`,{method:'DELETE'});await loadAves();await loadDashboard();setMessage($('#global-message'),'Ave excluída.');}catch(e){setMessage($('#global-message'),e.message,true);}}

function renderTree(node,container){if(!node)return;const div=document.createElement('div');div.className='tree-node';const strong=document.createElement('strong');strong.textContent=`${node.nome} · ${node.anilha}`;const small=document.createElement('small');small.textContent=`${labels[node.sexo]||node.sexo} · ${node.geracao===0?'ave consultada':`geração ${node.geracao}`}`;div.append(strong,small);container.append(div);if(node.pai){const label=document.createElement('p');label.textContent='Pai';label.className='eyebrow';div.append(label);renderTree(node.pai,div);}if(node.mae){const label=document.createElement('p');label.textContent='Mãe';label.className='eyebrow';div.append(label);renderTree(node.mae,div);}}
async function showGenealogy(id){const content=$('#genealogy-content');content.textContent='Carregando árvore genealógica...';$('#genealogy-dialog').showModal();try{const tree=await api(`/api/aves/${id}/genealogia`);content.replaceChildren();renderTree(tree,content);}catch(e){content.textContent=`Não foi possível carregar: ${e.message}`;}}
$('#close-genealogy').addEventListener('click',()=>$('#genealogy-dialog').close());

const reproductionForm=$('#reproduction-form');reproductionForm.addEventListener('submit',async event=>{event.preventDefault();const button=reproductionForm.querySelector('button[type="submit"]');if(button.disabled)return;button.disabled=true;button.textContent='Registrando...';try{await api('/api/reproducoes',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(reproductionForm).entries()))});reproductionForm.reset();setMessage($('#global-message'),'Cruzamento registrado.');await loadReproductions();}catch(e){setMessage($('#global-message'),e.message,true);}finally{button.disabled=false;button.textContent='Registrar cruzamento';}});
async function loadReproductions(){const stateEl=$('#reproductions-state'),table=$('#reproductions-table');stateEl.textContent='Carregando cruzamentos...';table.replaceChildren();try{const result=await api('/api/reproducoes');fillSelect($('#offspring-form').reproducao_id,result.dados.map(r=>({id:r.id,nome:`${r.nome_macho} × ${r.nome_femea} (${r.data_cruzamento})`})),'Selecione o cruzamento');fillSelect($('#offspring-form').ave_id,state.aves.filter(a=>a.origem==='CRIATORIO'&&a.status==='ATIVO'&&a.pertence_plantel),'Selecione o filhote');stateEl.textContent=result.dados.length?`${result.dados.length} cruzamento(s).`:'';if(!result.dados.length){emptyState(table,'Nenhum cruzamento registrado.');return;}const rows=result.dados.map(r=>{const tr=document.createElement('tr');addCell(tr,r.nome_macho);addCell(tr,r.nome_femea);addCell(tr,r.data_cruzamento);addCell(tr,r.data_nascimento||'Pendente');addCell(tr,r.total_filhotes);const td=document.createElement('td'),btn=document.createElement('button');btn.className='small-btn';btn.textContent='Informar nascimento';btn.addEventListener('click',()=>updateBirthDate(r.id));td.append(btn);tr.append(td);return tr;});table.replaceChildren(makeTable(['Macho','Fêmea','Cruzamento','Nascimento','Filhotes','Ações'],rows));}catch(e){stateEl.textContent=`Erro: ${e.message}`;}}

async function updateBirthDate(id){const data=prompt('Informe a data de nascimento no formato AAAA-MM-DD:');if(!data)return;try{await api(`/api/reproducoes/${id}/nascimento`,{method:'PATCH',body:JSON.stringify({data_nascimento:data})});setMessage($('#global-message'),'Data de nascimento atualizada.');await loadReproductions();}catch(e){setMessage($('#global-message'),e.message,true);}}
const offspringForm=$('#offspring-form');offspringForm.addEventListener('submit',async event=>{event.preventDefault();const button=offspringForm.querySelector('button[type="submit"]');if(button.disabled)return;button.disabled=true;button.textContent='Vinculando...';const d=Object.fromEntries(new FormData(offspringForm).entries());try{await api(`/api/reproducoes/${d.reproducao_id}/filhotes`,{method:'POST',body:JSON.stringify({ave_id:d.ave_id})});offspringForm.reset();setMessage($('#global-message'),'Filhote vinculado ao cruzamento.');await loadReproductions();}catch(e){setMessage($('#global-message'),e.message,true);}finally{button.disabled=false;button.textContent='Vincular filhote';}});

const movementForm=$('#movement-form');movementForm.addEventListener('submit',async event=>{event.preventDefault();const button=movementForm.querySelector('button[type="submit"]');if(button.disabled)return;button.disabled=true;button.textContent='Registrando...';try{await api('/api/movimentacoes',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(movementForm).entries()))});movementForm.reset();setMessage($('#global-message'),'Movimentação registrada.');await loadMovements();await loadAves();await loadDashboard();}catch(e){setMessage($('#global-message'),e.message,true);}finally{button.disabled=false;button.textContent='Registrar movimentação';}});
async function loadMovements(){const stateEl=$('#movements-state'),table=$('#movements-table');stateEl.textContent='Carregando movimentações...';table.replaceChildren();try{const result=await api('/api/movimentacoes');stateEl.textContent=result.dados.length?`${result.dados.length} movimentação(ões).`:'';if(!result.dados.length){emptyState(table,'Nenhuma movimentação registrada.');return;}const rows=result.dados.map(m=>{const tr=document.createElement('tr');addCell(tr,m.nome_ave);addCell(tr,m.anilha);addCell(tr,labels[m.tipo]||m.tipo);addCell(tr,m.data_evento);addCell(tr,m.responsavel);return tr;});table.replaceChildren(makeTable(['Ave','Anilha','Tipo','Data','Responsável'],rows));}catch(e){stateEl.textContent=`Erro: ${e.message}`;}}

async function init(){if(!state.token)return;try{const result=await api('/api/auth/me');showApp(result.usuario);await loadDashboard();}catch{logout();}}
init();
