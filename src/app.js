import { icon, navIcons } from './icons.js';
import { goalWalletId, goalBreakdown } from './savings.js';
import { savingsPlans, walletAvailable } from './savings.js';
import { walletColor, defaultWalletColor } from './wallet-colors.js';
import { safeWalletLink } from './wallet-links.js';
import { installAurex } from './pwa.js';
import { liveQuery } from 'dexie';
import { seed } from './db.js';
import { readLedger, saveRecord, deleteRecord, addAllocation, backup, restore, saveSavingsPlan, undoSavingsTransfer, resetLedger, syncWallet, saveAlertSetting } from './ledger.js';
import { pages, categories, escapeHtml as e, money, today, monthNow, button, select, renderPage, entriesList, filteredEntries, currentAlerts, alertBanners } from './views.js';
import { defaultAlertPreferences, trackAlertDates } from './alerts.js';
import './style.css';

// This object holds the current screen and its filters.
const state = {
  page: 'Overview',
  dark: localStorage.getItem('mt-theme') === 'dark',
  budgetMonth: monthNow(),
  forecastDays: '7',
  forecastWallet: 'all',
  overviewWallet: 'all',
  insightsMonth: monthNow(),
  filters: { search:'', type:'all', wallet:'all', category:'all', from:'', to:'' }
};
let data = { wallets:[], transactions:[], goals:[], allocations:[], budgets:[] };
const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
let messageTimer;
const dismissedAlerts=new Set();
const alertDateKey='aurex-alert-dates';
function loadAlertDates() {
  try { return JSON.parse(localStorage.getItem(alertDateKey) || '{}') || {}; }
  catch { return {}; }
}
function notify(text) {
  const box = document.querySelector('#message');
  box.textContent = text;
  box.classList.add('visible');
  clearTimeout(messageTimer);
  messageTimer = setTimeout(()=>box.classList.remove('visible'), 3500);
}

function render() {
  document.documentElement.classList.toggle('dark', state.dark);
  localStorage.setItem('mt-theme', state.dark ? 'dark' : 'light');
  const dateLabel=new Date().toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric'});
  const alerts=currentAlerts(data);
  const previous=loadAlertDates();
  state.alertDates=trackAlertDates(alerts,previous);
  if (JSON.stringify(previous)!==JSON.stringify(state.alertDates)) {
    localStorage.setItem(alertDateKey,JSON.stringify(state.alertDates));
  }
  const active=new Set(alerts.map(a=>a.id));
  for (const id of dismissedAlerts) if (!active.has(id)) dismissedAlerts.delete(id);
  const unread=alerts.filter(a=>!(data.alertRead || []).includes(a.id)).length;
  const descriptions={
    Overview:'Your financial snapshot at a glance.',
    Wallets:'Manage your balances in one place.',
    Transactions:'Review and manage your money activity.',
    'Savings goals':'Track the progress of your savings.',
    Budgets:'Set daily limits and review your monthly plan.',
    Insights:'Explore your income and spending trends.',
    Settings:'Manage appearance and local data.',
    Alerts:'Review reminders from your wallet and budget activity.'
  };
  app.innerHTML = '<div class="app-shell"><aside class="sidebar">'+
    '<div class="brand"><div class="brand-mark">'+icon('brand',25)+'</div><div><b>Aurex</b><span>Personal finance</span></div>'+button('×','menu','','mobile-close')+'</div>'+
    '<div class="side-label">WORKSPACE</div><nav>'+pages.map((p,i)=>
      '<button class="nav-item '+(p===state.page?'active':'')+'" data-action="navigate" data-id="'+i+'" '+(p===state.page?'aria-current="page"':'')+'><span>'+icon(navIcons[i])+'</span>'+p+'</button>').join('')+'</nav>'+
    '<div class="profile"><div class="avatar">'+icon('shield',21)+'</div><div><b>Local workspace</b><span>Private on this device</span></div></div></aside>'+
    '<div class="scrim" data-action="menu"></div><main class="main"><header class="topbar">'+
    button(icon('menu'),'menu','','menu-btn')+'<div class="breadcrumb">Workspace <span>/</span> <b>'+state.page+'</b></div>'+
    '<div class="top-actions"><span class="today">'+dateLabel+'</span>'+
    button('<span class="bell-wrap" aria-label="Alerts">'+icon('bell')+(unread?'<i>'+Math.min(unread,99)+'</i>':'')+'</span>','page-Alerts','','icon-btn')+
    button(icon(state.dark?'sun':'moon'),'theme','','icon-btn')+
    button(icon('plus',17)+' Add entry','new-transactions','','add-btn')+'</div></header><div class="content">'+
    '<div class="welcome"><div><div class="eyebrow">PERSONAL FINANCE</div><h1>'+state.page+
    '</h1><p>'+descriptions[state.page]+'</p></div></div>'+
    alertBanners(alerts.filter(a=>!dismissedAlerts.has(a.id)),state.alertDates)+
    renderPage(data,state)+'</div></main></div>';
}


function closeModal() { modal.innerHTML = ''; }
function showSync(id) {
  const wallet=data.wallets.find(w=>w.id===id);
  if (!wallet) return;
  const history=(wallet.adjustments || []).slice().reverse().slice(0,5);
  modal.innerHTML='<div class="modal-backdrop"><form class="modal" data-kind="sync" data-id="'+id+'">'+
    '<div class="modal-head"><h2>Sync '+e(wallet.name)+'</h2>'+button('×','close','','icon-btn')+'</div>'+
    '<p>Check the balance in your wallet app, then enter it here. This updates your Aurex record only.</p>'+
    '<p class="modal-note">Tracked balance · '+money(wallet.balance)+'</p>'+
    field('Actual balance (IDR)','actual','number',wallet.balance,'min="0" step="1" required')+
    '<p class="modal-note" data-sync-preview>Adjustment · '+money(0)+'</p>'+
    (history.length?'<div class="allocation-list">'+history.map(a=>'<div><span>'+e(new Date(a.date).toLocaleString())+
      '</span><b>'+(a.delta>0?'+':'')+money(a.delta)+'</b></div>').join('')+'</div>':'')+
    '<button class="add-btn submit-btn" type="submit">Save sync</button></form></div>';
  modal.querySelector('input').focus();
}
function showAlertSettings() {
  const p={...defaultAlertPreferences,...data.alertPreferences};
  const check=(key,label)=>'<label class="check-setting"><input type="checkbox" name="'+key+'" '+(p[key]?'checked':'')+'> '+label+'</label>';
  modal.innerHTML='<div class="modal-backdrop"><form class="modal" data-kind="alert-settings">'+
    '<div class="modal-head"><h2>Smart alerts</h2>'+button('×','close','','icon-btn')+'</div>'+
    check('budgets','Daily budget warnings (80% and over)')+check('lowBalance','Low spendable wallet balance')+
    check('savings','Savings milestones and planned transfers')+
    field('Low balance threshold (IDR)','lowThreshold','number',p.lowThreshold,'min="0" step="1" required')+
    '<p class="modal-note">Alerts appear inside Aurex while it is open.</p>'+
    '<button class="add-btn submit-btn" type="submit">Save preferences</button></form></div>';
}
async function markAlertsRead(ids) {
  const read=[...new Set([...(data.alertRead || []),...ids])].slice(-200);
  await saveAlertSetting('alertRead',read);
  data.alertRead=read;
}
function field(label, name, type, value = '', extra = '') {
  return '<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+e(value)+'" '+extra+'></label>';
}
function choice(label, name, values, current) {
  return '<label>'+label+select(name,values,current,'required')+'</label>';
}
function showForm(kind, id = 0, mode = '') {
  const item = id ? data[kind]?.find(row=>row.id===id) : null;
  let title = '', fields = '';
  if (kind==='transactions') {
    if (!data.wallets.length) return notify('Create a wallet first.');
    title=item?'Edit entry':'Add an entry';
    fields=choice('Type','type',[['expense','Expense'],['income','Income'],['transfer','Transfer between wallets']],item?.type || (mode==='transfer'?'transfer':'expense'))+
      field('Amount (IDR)','amount','number',item?.amount ?? '', 'min="1" step="1" required')+
      '<div data-entry-category>'+choice('Category','category',categories.map(c=>[c,c]),item?.category || 'Food')+'</div>'+
      choice('Wallet / from wallet','walletId',data.wallets.map(w=>[w.id,w.name]),item?.walletId || data.wallets[0].id)+
      '<div data-transfer-fields>'+choice('To wallet','toWalletId',data.wallets.map(w=>[w.id,w.name]),item?.toWalletId || data.wallets[1]?.id || data.wallets[0].id)+
      field('Admin fee / tax (IDR, charged to source)','fee','number',item?.fee || 0,'min="0" step="1" required')+
      field('Transfer service (optional)','service','text',item?.service || '')+
      '<p class="modal-note" data-transfer-total></p></div>'+
      field('Date','date','date',item?.date.slice(0,10) || today(),'required')+
      field('Note (optional)','note','text',item?.note || '');
  }
  if (kind==='wallets') {
    title=item?'Edit wallet':'Create a wallet';
    fields=field('Wallet name','name','text',item?.name || '', 'required')+
      field('Wallet color','color','color',item?walletColor(item.color):defaultWalletColor,'required')+
      field('App link (optional)','appLink','text',item?.appLink || '', 'placeholder="https://..."')+
      '<p class="modal-note">GoPay, ShopeePay and OVO have defaults. Add a verified HTTPS link to customize.</p>'+
      field('Starting balance (IDR)','openingBalance','number',item?.openingBalance ?? item?.balance ?? 0,'min="0" step="1" required');
  }
  if (kind==='goals') {
    if (!data.wallets.length) return notify('Create a wallet first.');
    title=item?'Edit goal':'New savings goal';
    const linked=item ? goalWalletId(item,data.allocations) : null;
    fields=field('Goal name','name','text',item?.name || '', 'required')+
      choice('Savings e-wallet','walletId',data.wallets.map(w=>[w.id,w.name]),linked || data.wallets[0].id)+
      field('Target amount (IDR)','target','number',item?.target || '', 'min="1" step="1" required')+
      field('Target date (optional)','deadline','date',item?.deadline || '')+
      '<p class="modal-note">Savings are reserved inside this wallet. Take back existing savings before changing wallets.</p>';
  }
  if (kind==='budgets') {
    title=item?.recurring?'Edit daily limit':'Set a daily limit';
    fields=choice('Category','category',categories.filter(c=>!['Allowance','Salary','Gift'].includes(c)).map(c=>[c,c]),item?.category || 'Food')+
      field('Daily limit (IDR)','limit','number',item?.limit || '', 'min="1" step="1" required')+
      '<p class="modal-note">This limit applies every day. Saving changes the current daily limit for all monthly summaries.</p>';
  }
  if (kind==='allocations') {
    if (!data.wallets.length) return notify('Create a wallet first.');
    const goal=data.goals.find(g=>g.id===id);
    const linked=goalWalletId(goal,data.allocations);
    const funded=goalBreakdown(goal,data.allocations).filter(b=>b.saved>0);
    if (mode==='add' && !linked) return notify('Edit the goal to link a wallet first.');
    const choices=mode==='add' ? data.wallets.filter(w=>w.id===linked) :
      data.wallets.filter(w=>funded.some(b=>b.walletId===w.id));
    if (!choices.length) return notify('There is no wallet savings balance to take back.');
    title=mode==='add'?'Set money aside':'Take money back';
    fields='<p>For '+e(data.goals.find(g=>g.id===id)?.name)+'</p>'+
      choice('Wallet','walletId',choices.map(w=>[w.id,w.name]),choices[0].id)+
      field('Amount (IDR)','amount','number','','min="1" step="1" required');
  }
  if (kind==='plan') {
    const goal=data.goals.find(g=>g.id===id);
    const destination=goal && goalWalletId(goal,data.allocations);
    if (!destination) return notify('Edit the goal to link its destination wallet first.');
    const plans=savingsPlans(goal,data.allocations);
    const sources=data.wallets.filter(w=>w.id!==destination &&
      (mode==='reserve' || plans.some(p=>p.walletId===w.id)));
    if (!sources.length) return notify(mode==='reserve'?'Add another source wallet first.':'No pending savings to transfer.');
    title=mode==='reserve'?'Plan savings':mode==='transfer'?'Record savings transfer':'Release planned savings';
    fields='<p class="modal-note">To '+e(data.wallets.find(w=>w.id===destination)?.name)+'</p>'+
      choice('Source wallet','walletId',sources.map(w=>[w.id,w.name]),sources[0].id)+
      '<div class="plan-preview" data-plan-preview></div>'+
      field('Amount (IDR)','amount','number','','min="1" step="1" required')+
      (mode==='transfer'?field('Transfer fee (IDR)','fee','number',0,'min="0" step="1" required'):'')+
      field('Date','date','date',today(),'required');
  }
  modal.innerHTML='<div class="modal-backdrop"><form class="modal" data-kind="'+kind+'" data-id="'+id+'" data-mode="'+mode+'">'+
    '<div class="modal-head"><h2>'+title+'</h2>'+button('×','close','','icon-btn')+'</div>'+
    fields+'<button class="add-btn submit-btn" type="submit">Save</button></form></div>';
  if (kind==='transactions') updateEntryFields(modal.querySelector('form'));
  if (kind==='plan') updatePlanPreview(modal.querySelector('form'));
  modal.querySelector('input, select')?.focus();
}

function updatePlanPreview(form) {
  const wallet=data.wallets.find(w=>w.id===Number(form.elements.walletId.value));
  const goal=data.goals.find(g=>g.id===Number(form.dataset.id));
  if (!wallet || !goal) return;
  const pending=savingsPlans(goal,data.allocations).find(p=>p.walletId===wallet.id)?.amount || 0;
  const spendable=walletAvailable(wallet,data.allocations,data.goals);
  const amount=Number(form.elements.amount.value) || 0;
  const fee=Number(form.elements.fee?.value) || 0;
  const after=form.dataset.mode==='reserve' ? spendable-amount :
    form.dataset.mode==='release' ? spendable+amount : spendable-fee;
  form.querySelector('[data-plan-preview]').textContent='Wallet balance '+money(wallet.balance)+
    ' · Spendable '+money(spendable)+' · Planned '+money(pending)+' · Spendable after '+money(after);
}

function updateEntryFields(form) {
  const transfer=form.elements.type.value==='transfer';
  for (const [selector,visible] of [['[data-entry-category]',!transfer],['[data-transfer-fields]',transfer]]) {
    const group=form.querySelector(selector);
    group.hidden=!visible;
    for (const input of group.querySelectorAll('input, select')) input.disabled=!visible;
  }
  if (transfer) updateTransferTotal(form);
}

function updateTransferTotal(form) {
  const amount=Number(form.elements.amount.value) || 0;
  const fee=Number(form.elements.fee.value) || 0;
  form.querySelector('[data-transfer-total]').textContent=
    'Source pays '+money(amount+fee)+' · Destination receives '+money(amount);
}

document.addEventListener('click', async event => {
  const target=event.target.closest('[data-action]');
  if (!target) {
    if (event.target.classList.contains('modal-backdrop')) closeModal();
    return;
  }
  const action=target.dataset.action, id=Number(target.dataset.id);
  try {
    if (action==='navigate') { state.page=pages[id]; closeModal(); render(); }
    else if (action==='overview-wallet') { state.overviewWallet=target.dataset.id; render(); }
    else if (action.startsWith('page-')) { state.page=action.slice(5); render(); }
    else if (action==='theme') { state.dark=!state.dark; render(); }
    else if (action==='sync-wallet') showSync(id);
    else if (action==='alert-settings') showAlertSettings();
    else if (action==='dismiss-alert') { dismissedAlerts.add(target.dataset.id); render(); }
    else if (action==='read-alerts') {
      const ids=currentAlerts(data).map(a=>a.id);
      await markAlertsRead(ids);
      ids.forEach(id=>dismissedAlerts.add(id));
      render(); notify('Alerts marked read.');
    }
    else if (action==='open-alert') {
      const alert=currentAlerts(data).find(a=>a.id===target.dataset.id);
      if (alert) {
        await markAlertsRead([alert.id]); dismissedAlerts.add(alert.id);
        state.page=alert.page; closeModal(); render();
      }
    }
    else if (action==='install-pwa') {
      if (!await installAurex()) notify('Use your browser menu to install Aurex or add it to the home screen.');
    }
    else if (action==='menu') { document.querySelector('.sidebar').classList.toggle('open'); document.querySelector('.scrim').classList.toggle('shown'); }
    else if (action==='close') closeModal();
    else if (action==='reset-ledger') {
      modal.innerHTML='<div class="modal-backdrop"><form class="modal" data-kind="reset">'+
        '<div class="modal-head"><h2>Erase local ledger</h2>'+button('×','close','','icon-btn')+'</div>'+
        '<p>This permanently deletes your wallets, transactions, savings, budgets and app preferences from this browser. Export a backup first if you want to keep them.</p>'+
        field('Type RESET to confirm','confirmation','text','','autocomplete="off" spellcheck="false" required')+
        '<button class="reset-btn submit-btn" type="submit" disabled>Erase all data</button></form></div>';
      modal.querySelector('input').focus();
    }
    else if (action==='new-transfer') showForm('transactions',0,'transfer');
    else if (action.startsWith('new-')) showForm(action.slice(4));
    else if (action.startsWith('edit-')) showForm(action.slice(5),id);
    else if (action.startsWith('delete-')) {
      if (confirm('Delete this record?')) { await deleteRecord(action.slice(7),id); notify('Deleted.'); }
    }
    else if (action==='allocate' || action==='withdraw') showForm('allocations',id,action==='allocate'?'add':'remove');
    else if (action==='plan' || action==='plan-transfer' || action==='plan-release') {
      showForm('plan',id,action==='plan'?'reserve':action==='plan-transfer'?'transfer':'release');
    }
    else if (action==='undo-savings') {
      if (confirm('Undo this recorded transfer and return it to planned savings?')) {
        await undoSavingsTransfer(id); notify('Savings transfer undone.');
      }
    }
    else if (action==='clear-filters') {
      state.filters={search:'',type:'all',wallet:'all',category:'all',from:'',to:''}; render();
    }
    else if (action==='backup') download(JSON.stringify(await backup(),null,2),'application/json','aurex-'+today()+'.json');
    else if (action==='csv') exportCsv();
  } catch (error) { notify(error.message || 'Something went wrong.'); }
});

document.addEventListener('submit', async event => {
  const form=event.target.closest('form[data-kind]');
  if (!form) return;
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  const kind=form.dataset.kind, id=Number(form.dataset.id);
  for (const key of ['amount','walletId','toWalletId','fee','openingBalance','target','limit']) {
    if (key in values) values[key]=Number(values[key]);
  }
  for (const key of ['name','note','service']) if (key in values) values[key]=values[key].trim();
  if (kind==='wallets') {
    values.appLink=values.appLink?.trim() || '';
    if (values.appLink && !safeWalletLink(values.appLink)) return notify('Use a valid HTTPS or ShopeePay Indonesia link.');
  }
  if ('name' in values && !values.name) return notify('Enter a name.');
  const submit=form.querySelector('[type="submit"]');
  submit.disabled=true;
  try {
    if (kind==='sync') {
      await syncWallet(id,Number(values.actual));
      closeModal(); notify('Wallet balance synced.');
      return;
    }
    if (kind==='alert-settings') {
      const lowThreshold=Number(values.lowThreshold);
      if (!Number.isSafeInteger(lowThreshold) || lowThreshold<0) throw Error('Enter a valid threshold.');
      await saveAlertSetting('alertPreferences',{
        budgets:!!values.budgets, lowBalance:!!values.lowBalance, savings:!!values.savings, lowThreshold
      });
      closeModal(); notify('Alert preferences saved.');
      return;
    }
    if (kind==='reset') {
      await resetLedger(values.confirmation);
      localStorage.removeItem('mt-theme');
      localStorage.removeItem(alertDateKey);
      dismissedAlerts.clear();
      state.dark=false;
      state.page='Settings';
      state.overviewWallet='all';
      state.forecastWallet='all';
      state.forecastDays='7';
      state.budgetMonth=monthNow();
      state.insightsMonth=monthNow();
      state.filters={search:'',type:'all',wallet:'all',category:'all',from:'',to:''};
      render();
      closeModal(); notify('Local ledger erased.');
      return;
    }
    if (kind==='plan') await saveSavingsPlan(id,values.walletId,values.amount,form.dataset.mode,values.date,values.fee || 0);
    else if (kind==='allocations') await addAllocation(id,values.walletId,values.amount,form.dataset.mode,today());
    else {
      if (kind==='transactions') {
        values.date=new Date(values.date+'T12:00:00').toISOString();
        if (values.type==='transfer') values.category='Transfer';
      }
      await saveRecord(kind,values,id);
    }
    closeModal(); notify('Saved.');
  } catch (error) { notify(error.message || 'Could not save.'); }
  finally { submit.disabled=false; }
});

document.addEventListener('input', event => {
  const el=event.target;
  if (el.name==='actual' && el.closest('form[data-kind="sync"]')) {
    const wallet=data.wallets.find(w=>w.id===Number(el.form.dataset.id));
    const delta=Number(el.value)-Number(wallet?.balance || 0);
    el.form.querySelector('[data-sync-preview]').textContent='Adjustment · '+(delta>0?'+':'')+money(delta);
  }
  if (el.name==='confirmation' && el.closest('form[data-kind="reset"]')) {
    el.form.querySelector('[type="submit"]').disabled=el.value!=='RESET';
  }
  if (['amount','fee'].includes(el.name) && el.closest('form[data-kind="plan"]')) updatePlanPreview(el.form);
  if (['amount','fee'].includes(el.name) && el.closest('form[data-kind="transactions"]') &&
      el.form.elements.type.value==='transfer') updateTransferTotal(el.form);
  if (el.matches('[data-filter]')) {
    state.filters[el.name]=el.value;
    document.querySelector('#entries').innerHTML=entriesList(data,state.filters);
  }
});
document.addEventListener('change', async event => {
  const el=event.target;
  if (el.name==='walletId' && el.closest('form[data-kind="plan"]')) updatePlanPreview(el.form);
  if (el.name==='type' && el.closest('form[data-kind="transactions"]')) updateEntryFields(el.form);
  if (el.matches('[data-setting]') && el.value) { state[el.dataset.setting]=el.value; render(); }
  if (el.id==='import-file' && el.files[0]) {
    const file=el.files[0];
    if (!confirm('Restore this backup? Your current ledger will be replaced.')) { el.value=''; return; }
    try {
      await restore(JSON.parse(await file.text()));
      localStorage.removeItem(alertDateKey);
      dismissedAlerts.clear(); render(); notify('Backup restored.');
    }
    catch (error) { notify(error.message || 'Invalid backup.'); }
    el.value='';
  }
});
document.addEventListener('keydown', event => { if (event.key==='Escape') closeModal(); });

function download(content, type, filename) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=document.createElement('a');
  link.href=url; link.download=filename; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportCsv() {
  const rows=[['Date','Type','Category','Note','Wallet','Amount','Destination wallet','Transfer fee','Transfer service'],
    ...filteredEntries(data,state.filters).map(t=>[t.date.slice(0,10),t.type,t.category,t.note || '',
      data.wallets.find(w=>w.id===t.walletId)?.name || 'Wallet unavailable',t.amount,
      t.type==='transfer' ? data.wallets.find(w=>w.id===t.toWalletId)?.name || '' : '',
      t.type==='transfer' ? t.fee || 0 : '', t.type==='transfer' ? t.service || '' : ''])];
  const csv=rows.map(row=>row.map(value=>{
    let text=String(value);
    if (/^[=+@\-\t\r]/.test(text)) text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
  download('\ufeff'+csv,'text/csv;charset=utf-8','aurex-transactions-'+today()+'.csv');
  notify('CSV exported.');
}

// Dexie watches the database and refreshes the screen after every change.
async function start() {
  try {
    await seed();
    liveQuery(readLedger).subscribe({
      next(result) { data=result; render(); },
      error(error) { notify('Database error: '+error.message); }
    });
  } catch (error) { notify('Could not open the ledger: '+error.message); }
}
start();
// Refresh date-based alerts when the local day changes or the app resumes.
let alertDay=today();
function refreshAlertDay() {
  if (today()!==alertDay) { alertDay=today(); render(); }
}
setInterval(refreshAlertDay,60000);
document.addEventListener('visibilitychange',refreshAlertDay);
