import { sum, goalSaved, walletAvailable } from './ledger.js';

import { reportingEntries } from './balances.js';
import { recurringBudgets, budgetSpent, monthlyBudgetSummary } from './budgets.js';
import { icon } from './icons.js';
import { goalWalletId, goalBreakdown } from './savings.js';
import { savingsPlans, reservedTotal } from './savings.js';
import { walletSummary, balanceForecast } from './forecast.js';
import { walletColor, walletInk } from './wallet-colors.js';
import { walletLaunch } from './wallet-links.js';
import { buildAlerts } from './alerts.js';

export const categories = ['Food','Transport','Shopping','Education','Bills','Entertainment','Health','Allowance','Salary','Gift','Transfer fees','Other'];
export const pages = ['Overview','Wallets','Transactions','Savings goals','Budgets','Insights','Settings','Alerts'];
export const icons = ['⌂','▣','⇄','◎','◫','▥','⚙'];
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money = n => new Intl.NumberFormat('id-ID', {style:'currency', currency:'IDR', maximumFractionDigits:0}).format(Number(n) || 0);
export function today(date = new Date()) {
  return date.getFullYear() + '-' + String(date.getMonth()+1).padStart(2,'0') + '-' + String(date.getDate()).padStart(2,'0');
}
export const monthNow = () => today().slice(0,7);
export function button(label, action, id = '', style = 'outline-btn') {
  return '<button type="button" class="'+style+'" data-action="'+action+'" data-id="'+id+'">'+label+'</button>';
}
const e = escapeHtml;
const m = money;
const empty = text => '<p class="empty">'+e(text)+'</p>';
const head = (label, title, action = '') => '<div class="panel-head"><div><span class="eyebrow">'+label+'</span><h2>'+title+'</h2></div>'+action+'</div>';
const stat = (title, value, tone) => '<article class="stat-card '+tone+'"><div class="stat-icon">'+icon(tone==='mint'?'arrowDown':tone==='peach'?'arrowUp':'target')+'</div><span>'+title+'</span><b>'+m(value)+'</b></article>';
const progress = percent => '<div class="progress"><i class="'+(percent>100?'over-limit':'')+'" style="width:'+Math.max(0,Math.min(100,percent))+'%"></i></div>';
export function filteredEntries(data, f) {
  return data.transactions.filter(t => {
    const wallet = data.wallets.find(w => w.id === t.walletId);
    const destination = data.wallets.find(w => w.id === t.toWalletId);
    return (t.category+' '+(t.note||'')+' '+(t.service||'')+' '+(wallet?.name||'')+' '+(destination?.name||'')).toLowerCase().includes(f.search.toLowerCase()) &&
      (f.type === 'all' || t.type === f.type) && (f.wallet === 'all' || String(t.walletId) === f.wallet || String(t.toWalletId) === f.wallet) &&
      (f.category === 'all' || t.category === f.category) && (!f.from || t.date.slice(0,10)>=f.from) &&
      (!f.to || t.date.slice(0,10)<=f.to);
  });
}
function entryRow(t, data, actions) {
  const wallet = data.wallets.find(w => w.id === t.walletId);
  if (t.type==='transfer') {
    const destination=data.wallets.find(w=>w.id===t.toWalletId);
    return '<div class="transaction-row"><div class="tx-icon income">⇄</div><div class="tx-name"><b>Transfer</b><span>'+
      e(wallet?.name || 'Wallet')+' → '+e(destination?.name || 'Wallet')+
      (t.service?' · '+e(t.service):'')+(t.note?' · '+e(t.note):'')+'</span></div>'+
      '<div class="transfer-amount"><strong>'+m(t.amount)+'</strong>'+
      (Number(t.fee)>0?'<span class="transfer-fee">−'+m(t.fee)+' fee</span>':'')+'</div>'+
      (actions?'<div class="row-actions">'+button('Edit','edit-transactions',t.id,'icon-btn')+button('×','delete-transactions',t.id,'icon-btn danger-icon')+'</div>':'')+'</div>';
  }
  return '<div class="transaction-row"><div class="tx-icon '+t.type+'">'+(t.type==='income'?'↙':'↗')+'</div>'+
    '<div class="tx-name"><b>'+e(t.category)+'</b><span>'+e(t.note || t.date.slice(0,10))+' · '+e(wallet?.name || 'Wallet unavailable')+'</span></div>'+
    '<strong class="'+(t.type==='income'?'positive':'negative')+'">'+(t.type==='income'?'+':'−')+m(t.amount)+'</strong>'+
    (actions?'<div class="row-actions">'+button('Edit','edit-transactions',t.id,'icon-btn')+button('×','delete-transactions',t.id,'icon-btn danger-icon')+'</div>':'')+'</div>';
}
export function entriesList(data, filters) {
  const rows = filteredEntries(data, filters);
  return rows.map(t => entryRow(t,data,true)).join('') || empty('No matching entries.');
}
function options(values, current) {
  return values.map(([value,label]) => '<option value="'+e(value)+'" '+(String(value)===String(current)?'selected':'')+'>'+e(label)+'</option>').join('');
}
export function select(name, values, current, extra = '') {
  return '<select name="'+name+'" '+extra+'>'+options(values,current)+'</select>';
}
const categoryOptions = categories.map(c=>[c,c]);
function chart(rows) {
  const max = Math.max(1,...rows.flatMap(r=>[r.income,r.spending]));
  return '<div class="bar-chart">'+rows.map(r=>'<div class="bar-column"><div class="bar-pair" title="'+e(r.label)+' · Income '+m(r.income)+' · Spending '+m(r.spending)+'">'+
    '<i class="income-bar" style="height:'+r.income/max*100+'%"></i><i class="spend-bar" style="height:'+r.spending/max*100+'%"></i></div><span>'+e(r.label)+'</span></div>').join('')+'</div>';
}
function flowRows(data, dates, keyLength) {
  return dates.map(({key,label}) => {
    const rows = reportingEntries(data.transactions).filter(t=>t.date.slice(0,keyLength)===key);
    return {label,income:sum(rows.filter(t=>t.type==='income')),spending:sum(rows.filter(t=>t.type==='expense'))};
  });
}
function statsFor(rows) {
  rows=reportingEntries(rows);
  const income=sum(rows.filter(t=>t.type==='income')), spending=sum(rows.filter(t=>t.type==='expense'));
  return {income,spending,net:income-spending};
}
function goalCard(g,d) {
  const saved=goalSaved(g,d.allocations), pct=g.target?saved/g.target*100:0;
  const breakdown=goalBreakdown(g,d.allocations);
  const linked=goalWalletId(g,d.allocations);
  const wallet=d.wallets.find(w=>w.id===linked);
  const allocated=breakdown.reduce((s,b)=>s+b.allocated+b.opening,0) +
    (linked ? 0 : Number(g.openingSaved ?? g.saved ?? 0));
  const withdrawn=breakdown.reduce((s,b)=>s+b.withdrawn,0);
  const plans=savingsPlans(g,d.allocations);
  const planned=plans.reduce((s,p)=>s+p.amount,0);
  return '<article class="panel wallet-card goal-card"><div class="wallet-card-top"><span class="goal-badge">'+icon('target')+'</span><div class="row-actions">'+
    button('Edit','edit-goals',g.id,'icon-btn')+button('×','delete-goals',g.id,'icon-btn danger-icon')+'</div></div>'+
    '<span class="eyebrow">SAVINGS GOAL</span><h2>'+e(g.name)+'</h2>'+
    '<div class="linked-wallet">'+icon('wallet',16)+' '+e(wallet?.name || 'Wallet not linked')+'</div>'+
    (wallet?'<small>Tracked wallet balance · '+m(wallet.balance)+'</small>':'')+
    '<span class="eyebrow">ACTUALLY SAVED</span><strong>'+m(saved)+'</strong>'+progress(pct)+
    '<small>'+pct.toFixed(0)+'% of '+m(g.target)+(g.deadline?' · Due '+e(g.deadline):'')+'</small>'+
    '<div class="savings-totals"><div><span>Total allocated</span><b>'+m(allocated)+'</b></div>'+
    '<div><span>Planned to transfer</span><b>'+m(planned)+'</b></div>'+
    '<div><span>Taken back</span><b>'+m(withdrawn)+'</b></div></div>'+
    (plans.length?'<div class="plan-list">'+plans.map(p=>{
      const source=d.wallets.find(w=>w.id===p.walletId);
      return '<div><b>'+e(source?.name || 'Source wallet')+'</b><span>Balance '+m(source?.balance)+
        ' · Spendable '+m(source?walletAvailable(source,d.allocations,d.goals):0)+'</span><span>Planned '+m(p.amount)+'</span></div>';
    }).join('')+'</div>':'')+
    '<div class="wallet-breakdown">'+breakdown.map(b=>'<div><span>'+e(d.wallets.find(w=>w.id===b.walletId)?.name || 'Wallet')+
      '</span><b>'+m(b.saved)+' saved</b></div>').join('')+'</div>'+
    '<div class="goal-actions">'+button('Plan savings','plan',g.id,'add-btn')+
      button('Record transfer','plan-transfer',g.id)+button('Release plan','plan-release',g.id)+
      button('Mark already saved','allocate',g.id)+button('Take back','withdraw',g.id)+'</div>'+
    '<div class="allocation-list">'+d.allocations.filter(a=>a.goalId===g.id && !['reserve','release'].includes(a.mode)).map(a=>'<div><span>'+e(d.wallets.find(w=>w.id===a.walletId)?.name || 'Wallet')+' · '+(a.mode==='remove'?'withdrawn':'allocated')+'</span><b>'+(a.mode==='remove'?'−':'+')+m(a.amount)+'</b></div>').join('')+'</div>'+
    d.transactions.filter(t=>t.savingsGoalId===g.id).map(t=>'<div class="allocation-list"><div><span>Transfer '+m(t.amount)+'</span>'+
      button('Undo','undo-savings',t.id)+'</div></div>').join('')+'</article>';
}
function renderBudgets(d, state) {
  const month=state.budgetMonth;
  const daily=recurringBudgets(d.budgets);
  const legacy=d.budgets.filter(b=>!b.recurring);
  const summary=monthlyBudgetSummary(d.budgets,d.transactions,month);
  const cards=daily.map(b=>{
    const spent=budgetSpent(b,d.transactions,today()), pct=spent/b.limit*100;
    return '<article class="panel budget-card"><div class="wallet-card-top"><b>'+e(b.category)+'</b><div class="row-actions">'+
      button('Edit','edit-budgets',b.id,'icon-btn')+button('×','delete-budgets',b.id,'icon-btn danger-icon')+'</div></div>'+
      '<strong>'+m(spent)+' <small>of '+m(b.limit)+'</small></strong>'+progress(pct)+
      '<div class="budget-foot"><span>'+pct.toFixed(0)+'% used</span><b>'+(spent>b.limit?m(spent-b.limit)+' over':m(b.limit-spent)+' left')+'</b></div>'+
      (pct>=80?'<p class="budget-warning">'+(pct>100?'Budget exceeded':'Near your limit')+'</p>':'')+'</article>';
  }).join('');
  return '<section class="panel">'+head('RECURRING DAILY LIMITS','Your daily budgets',button('+ Set daily limit','new-budgets','','add-btn'))+
    '<p class="budget-description">These limits repeat every day. Spending shown below is for today, '+e(today())+'.</p>'+
    '<div class="budget-grid">'+cards+'</div>'+
    (daily.length?'':empty('Set a daily limit for a category to get started.'))+'</section>'+
    '<section class="panel monthly-budget-summary">'+head('MONTHLY SUMMARY','Monthly budget')+
    '<div class="budget-toolbar"><label>Month<input type="month" data-setting="budgetMonth" value="'+e(month)+'"></label></div>'+
    '<p class="budget-description">'+summary.days+' days × your daily limits.</p>'+
    '<div class="budget-toolbar"><div><span>Total planned</span><b>'+m(summary.planned)+'</b></div>'+
    '<div><span>Spent in budgeted categories</span><b>'+m(summary.spent)+'</b></div>'+
    '<div><span>Remaining</span><b>'+m(summary.planned-summary.spent)+'</b></div></div>'+
    '<div class="category-legend">'+summary.categories.map(c=>'<div><span>'+e(c.category)+'</span><b>'+m(c.spent)+' / '+m(c.planned)+'</b></div>').join('')+'</div>'+
    (summary.categories.length?'':empty('No recurring daily limits yet.'))+'</section>'+
    (legacy.length?'<section class="panel monthly-budget-summary">'+head('PREVIOUS BUDGETS','Older budgets')+
      '<p>These are kept separately. Edit one to use its amount as a recurring daily limit.</p>'+
      '<div class="category-legend">'+legacy.map(b=>'<div><span>'+e(b.category)+' · '+m(b.limit)+' · '+e(b.date || b.month || '')+'</span><span class="row-actions">'+
        button('Convert','edit-budgets',b.id)+button('×','delete-budgets',b.id,'icon-btn danger-icon')+'</span></div>').join('')+'</div></section>':'');
}
function forecastChart(points) {
  const values=points.map(p=>p.balance);
  const low=Math.min(...values), high=Math.max(...values), range=high-low || 1;
  const coords=values.map((v,i)=>[8+i/(values.length-1)*584, 110-(v-low)/range*96]);
  const line=coords.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
  return '<svg class="forecast-chart" viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Estimated spendable balance trend">'+
    '<defs><linearGradient id="forecast-fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d49b13" stop-opacity=".28"/><stop offset="1" stop-color="#d49b13" stop-opacity=".02"/></linearGradient></defs>'+
    [14,46,78,110].map(y=>'<path d="M8 '+y+'H592" stroke="var(--grid)" stroke-dasharray="4 4"/>').join('')+
    '<path d="'+line+' L592 110 L8 110 Z" fill="url(#forecast-fill)"/>'+
    '<path d="'+line+'" fill="none" stroke="#d49b13" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>';
}
function launchLink(wallet) {
  const launch=walletLaunch(wallet);
  if (!launch) return '';
  const target=launch.url.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':'';
  return '<a class="wallet-launch" href="'+e(launch.url)+'"'+target+'>'+icon('arrowUp',16)+' '+e(launch.label)+'</a>';
}
function renderWallets(d,state) {
  const cards=d.wallets.map(w=>{
    const s=walletSummary(w,d.allocations,d.goals);
    return '<article class="panel wallet-card" style="--wallet-color:'+walletColor(w.color)+'"><div class="wallet-card-top"><span class="wallet-badge">'+icon('wallet')+'</span><div class="row-actions">'+
      button('Edit','edit-wallets',w.id,'icon-btn')+button('×','delete-wallets',w.id,'icon-btn danger-icon')+'</div></div>'+
      '<h2>'+e(w.name)+'</h2><small>Wallet balance</small><strong>'+m(s.balance)+'</strong>'+
      '<div class="wallet-metrics"><div><span>Saved in wallet</span><b>'+m(s.saved)+'</b></div>'+
      '<div><span>Planned savings</span><b>'+m(s.planned)+'</b></div></div>'+
      '<div class="wallet-spendable"><span>Spendable</span><b>'+m(s.spendable)+'</b></div>'+
      '<div class="goal-actions">'+button('Sync balance','sync-wallet',w.id)+launchLink(w)+'</div>'+
      (w.adjustments?.length?'<small>Last sync · '+e(new Date(w.adjustments.at(-1).date).toLocaleString())+'</small>':'')+'</article>';
  }).join('');
  const days=state.forecastDays==='30'?30:7;
  const wallet=d.wallets.some(w=>String(w.id)===state.forecastWallet)?state.forecastWallet:'all';
  const forecast=balanceForecast(d.wallets,d.allocations,d.goals,d.budgets,wallet,days,new Date());
  const hasBudgets=recurringBudgets(d.budgets).length>0;
  return '<section class="panel">'+head('WALLET DASHBOARD','Your wallets',button('+ New wallet','new-wallets','','add-btn'))+
    '<div class="wallet-grid">'+cards+'</div>'+(!cards?empty('Create a wallet to start.'): '')+'</section>'+
    '<section class="panel forecast-panel">'+head('BALANCE FORECAST','Spendable balance forecast')+
    '<div class="forecast-controls"><label>Wallet'+select('forecastWallet',[['all','All wallets'],...d.wallets.map(w=>[w.id,w.name])],wallet,'data-setting="forecastWallet"')+'</label>'+
    '<label>Period'+select('forecastDays',[['7','7 days'],['30','30 days']],days,'data-setting="forecastDays"')+'</label></div>'+
    (hasBudgets?'<div class="forecast-summary"><div><span>Spendable now</span><b>'+m(forecast.start)+'</b></div>'+
      '<div><span>Daily spending assumption</span><b>'+m(forecast.daily)+'</b></div>'+
      '<div><span>After '+days+' days</span><b class="'+(forecast.end<0?'negative':'')+'">'+m(forecast.end)+'</b></div></div>'+
      forecastChart(forecast.points)+'<div class="forecast-labels"><span>'+e(forecast.points[0].date)+'</span><span>'+e(forecast.points[days].date)+'</span></div>'+
      '<p class="forecast-note">Assumes the full daily budget is spent each day starting tomorrow. No future income, fees or new savings are included.'+
      (wallet!=='all'?' For this wallet, the entire daily budget is assumed to come from it.':'')+'</p>'
      :empty('Set recurring daily limits in Budgets to see a forecast.'))+'</section>';
}
function balancePanel(d,state,total,available) {
  const selected=d.wallets.find(w=>String(w.id)===state.overviewWallet);
  const color=walletColor(selected?.color);
  const ink=walletInk(color);
  const balance=selected?Number(selected.balance):total;
  const spendable=selected?walletSummary(selected,d.allocations,d.goals).spendable:available;
  const tabs=[{id:'all',name:'Combined wallets'},...d.wallets].map(w=>{
    const active=selected?String(selected.id)===String(w.id):w.id==='all';
    return '<button type="button" class="balance-tab '+(active?'active':'')+'" data-action="overview-wallet" data-id="'+e(w.id)+
      '" aria-pressed="'+active+'">'+e(w.name)+'</button>';
  }).join('');
  return '<section class="balance-card wallet-switcher" style="--wallet-color:'+color+';--wallet-ink:'+ink+
    ';--wallet-tint:'+(ink==='#ffffff'?'#000000':'#ffffff')+'">'+
    '<div class="balance-tabs" aria-label="Choose balance view">'+tabs+'</div>'+
    '<div class="balance-main"><div class="card-top">'+icon('wallet',19)+' '+e(selected?.name || 'Total wallet balance')+'</div>'+
    '<div class="big-number">'+m(balance)+'</div><div class="balance-links">'+button('View wallets','page-Wallets','','balance-link')+
    button('Transfer money','new-transfer','','balance-link')+(selected?launchLink(selected):'')+'</div></div>'+
    '<div class="balance-foot"><span>Available to spend</span><b>'+m(spendable)+'</b></div></section>';
}
export function currentAlerts(d) {
  return buildAlerts(d,today(),money,d.alertPreferences);
}
function alertDate(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Date(value).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
}
function alertList(alerts, read, dates={}, compact=false) {
  const rows=compact?alerts.slice(0,3):alerts;
  return rows.map(a=>'<div class="alert-row '+a.tone+'"><div><b>'+e(a.title)+'</b><span>'+e(a.detail)+
    '</span>'+(dates[a.id]?'<time datetime="'+e(dates[a.id])+'">'+e(alertDate(dates[a.id]))+'</time>':'')+
    '</div>'+button(read.includes(a.id)?'Open':'View','open-alert',e(a.id),'outline-btn')+'</div>').join('') ||
    empty('No active alerts. Your dashboard will update as your ledger changes.');
}
export function alertBanners(alerts, dates) {
  if (!alerts.length) return '';
  return '<section class="global-alerts" aria-label="Active notifications">'+alerts.map(a=>
    '<div class="alert-banner '+a.tone+'"><div><b>'+e(a.title)+'</b><span>'+e(a.detail)+
    '</span><time datetime="'+e(dates[a.id] || '')+'">'+e(alertDate(dates[a.id]))+'</time></div>'+
    '<div class="row-actions">'+button('View','open-alert',e(a.id),'outline-btn')+
    '<button type="button" class="icon-btn" data-action="dismiss-alert" data-id="'+e(a.id)+
    '" aria-label="Dismiss notification">×</button></div></div>').join('')+'</section>';
}
export function renderPage(d, state) {
  const total=sum(d.wallets,'balance'), saved=d.goals.reduce((s,g)=>s+goalSaved(g,d.allocations),0);
  const available=total-saved-reservedTotal(d.allocations);
  const month=statsFor(d.transactions.filter(t=>t.date.slice(0,7)===monthNow()));
  if(state.page==='Overview') {
    const days=Array.from({length:7},(_,i)=>{const date=new Date();date.setDate(date.getDate()-6+i);return {key:today(date),label:date.toLocaleDateString('en',{weekday:'short'})};});
    return balancePanel(d,state,total,available)+
      '<div class="section-label">This month</div><section class="stats-grid">'+
      stat('Income',month.income,'mint')+stat('Spending',month.spending,'peach')+stat('Set aside',saved,'sand')+'</section>'+
      '<section class="middle-grid"><article class="panel">'+head('THE FLOW','Money in & out')+
      '<div class="chart-legend"><span><i class="legend-dot income-dot"></i>Income</span><span><i class="legend-dot spend-dot"></i>Spending</span></div>'+chart(flowRows(d,days,10))+'</article>'+
      '<article class="panel">'+head('LITTLE BY LITTLE','Savings corner',button('See all','page-Savings goals','','text-btn'))+
      (d.goals.slice(0,3).map(g=>'<div class="goal-row"><div class="goal-icon">🌱</div><div class="goal-info"><div><b>'+e(g.name)+'</b><span>'+m(goalSaved(g,d.allocations))+' / '+m(g.target)+'</span></div>'+progress(goalSaved(g,d.allocations)/g.target*100)+'</div></div>').join('')||empty('Create a savings goal.'))+'</article></section>'+
      '<section class="panel recent-panel">'+head('THE LITTLE DETAILS','Recent activity',button('View all','page-Transactions','','text-btn'))+
      (d.transactions.slice(0,5).map(t=>entryRow(t,d,false)).join('')||empty('Add your first entry.'))+'</section>';
  }
  if(state.page==='Wallets') return renderWallets(d,state);
  if(state.page==='Alerts') {
    const alerts=currentAlerts(d), read=d.alertRead || [];
    return '<section class="panel">'+head('SMART ALERTS','Alert inbox',button('Mark all read','read-alerts'))+
      '<p class="budget-description">Alerts update from your local ledger. Manage preferences in Settings.</p>'+
      alertList(alerts,read,state.alertDates || {})+'</section>';
  }
  if(state.page==='Transactions') {
    const f=state.filters;
    return '<section class="panel">'+head('YOUR RECORDS','Transaction history',button('Export CSV','csv','','outline-btn'))+
      '<div class="filters"><label class="search-box"><input name="search" data-filter value="'+e(f.search)+'" placeholder="Search category, note or wallet"></label>'+
      select('type',[['all','All types'],['income','Income'],['expense','Expenses'],['transfer','Transfers']],f.type,'data-filter')+
      select('wallet',[['all','All wallets'],...d.wallets.map(w=>[w.id,w.name])],f.wallet,'data-filter')+
      select('category',[['all','All categories'],...categoryOptions,['Transfer','Transfer']],f.category,'data-filter')+'</div>'+
      '<div class="date-filters"><label>From<input type="date" name="from" data-filter value="'+e(f.from)+'"></label><label>To<input type="date" name="to" data-filter value="'+e(f.to)+'"></label>'+
      button('Clear filters','clear-filters','','text-btn')+'</div><div id="entries">'+entriesList(d,f)+'</div></section>';
  }
  if(state.page==='Savings goals') return '<section class="panel">'+head('SAVINGS','Your savings goals',button('+ New goal','new-goals','','add-btn'))+
    '<div class="goal-summary"><div><span>Actually saved</span><b>'+m(saved)+'</b></div><div><span>Planned to transfer</span><b>'+m(reservedTotal(d.allocations))+'</b></div><div><span>Spendable</span><b>'+m(available)+'</b></div></div>'+
    '<div class="wallet-grid">'+d.goals.map(g=>goalCard(g,d)).join('')+'</div>'+(!d.goals.length?empty('Create your first goal.'): '')+'</section>';
  if(state.page==='Budgets') return renderBudgets(d,state);
  if(state.page==='Insights') {
    const rows=d.transactions.filter(t=>t.date.slice(0,7)===state.insightsMonth), stats=statsFor(rows);
    const months=Array.from({length:6},(_,i)=>{const date=new Date();date.setDate(1);date.setMonth(date.getMonth()-5+i);return {key:today(date).slice(0,7),label:date.toLocaleDateString('en',{month:'short'})};});
    const expenses=reportingEntries(rows).filter(t=>t.type==='expense');
    const groups=categories.map(c=>({name:c,value:sum(expenses.filter(t=>t.category===c))})).filter(c=>c.value).sort((a,b)=>b.value-a.value);
    return '<div class="insights-toolbar"><h2>Monthly insights</h2><label>Choose month<input type="month" data-setting="insightsMonth" value="'+e(state.insightsMonth)+'"></label></div>'+
      '<section class="stats-grid">'+stat('Income this month',stats.income,'mint')+stat('Spending this month',stats.spending,'peach')+stat('Net cash flow',stats.net,'sand')+stat('Available money',available,'mint')+'</section>'+
      '<section class="analytics-grid"><article class="panel">'+head('THE BIG PICTURE','Six-month flow')+'<div class="chart-legend"><span><i class="legend-dot income-dot"></i>Income</span><span><i class="legend-dot spend-dot"></i>Spending</span></div>'+chart(flowRows(d,months,7))+'</article>'+
      '<article class="panel">'+head('WHERE IT GOES','Spending by category')+'<div class="category-legend">'+groups.map(c=>'<div class="category-item"><div><span><i class="spend-dot"></i>'+e(c.name)+'</span><b>'+m(c.value)+'</b></div>'+progress(c.value/stats.spending*100)+'</div>').join('')+'</div>'+(groups.length?'':empty('No spending this month.'))+'</article></section>'+
      '<section class="panel">'+head('MONTHLY SNAPSHOT',e(state.insightsMonth),button('Open history','page-Transactions','','text-btn'))+
      '<div class="insight-summary"><div><span>Money left this month</span><b>'+m(stats.net)+'</b></div><div><span>Transactions</span><b>'+rows.length+'</b></div><div><span>Largest expense</span><b>'+m(Math.max(0,...expenses.map(t=>Number(t.amount))))+'</b></div></div></section>';
  }
  return '<section class="panel settings-panel">'+head('YOUR PREFERENCES','Settings')+
    '<div class="setting-row"><div><b>Smart alerts</b><span>Choose alert types and the low balance threshold.</span></div>'+button('Configure','alert-settings')+'</div>'+
    '<div class="setting-row"><div><b>Appearance</b><span>Switch between light and dark mode.</span></div>'+button(state.dark?'Dark mode · Change':'Light mode · Change','theme')+'</div>'+
    '<div class="setting-row"><div><b>Backup your ledger</b><span>Save a JSON copy of your data.</span></div>'+button('Export backup','backup')+'</div>'+
    '<div class="setting-row"><div><b>Restore from backup</b><span>Import a previous JSON backup.</span></div><label class="outline-btn">Import backup<input id="import-file" type="file" accept=".json,application/json" hidden></label></div>'+
    '<div class="setting-row reset-setting"><div><b>Erase local ledger</b><span>Delete all wallets, transactions, savings and budgets.</span></div>'+button('Erase data','reset-ledger','','reset-btn')+'</div>'+
    '<div class="setting-row"><div><b>About Aurex</b><span>Created by zaz4mayor and ChatGPT.</span></div></div>'+
    '<div class="setting-row"><div><b>Install Aurex</b><span>Add Aurex to your device for a standalone view.</span></div>'+button('Install app','install-pwa')+'</div>'+
    '<p class="privacy-note">Your financial data stays in this browser on this device.</p></section>';
}
