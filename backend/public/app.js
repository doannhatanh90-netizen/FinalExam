'use strict';
const labels = { dashboard:'Tổng quan', projects:'Công trình', tasks:'Hạng mục', materials:'Vật tư', workers:'Nhân công', reports:'Báo cáo tiến độ', requests:'Thiếu vật tư', inspections:'Nghiệm thu', scan:'Quét mã QR' };
const icons = { dashboard:'▥', projects:'🏗', tasks:'▤', materials:'▦', workers:'👷', reports:'↗', requests:'⚠', inspections:'✓', scan:'▣' };
const colors = {projects:'#2563eb',tasks:'#7c3aed',materials:'#c2410c',workers:'#0e7490',reports:'#15803d',requests:'#b91c1c',inspections:'#0f766e'};
const fields = {
    projects:['name','address','leader','status'], tasks:['project','name','target','unit','note'],
    materials:['project','name','quantity','unit','minStock','note'], workers:['project','name','quantity','note'],
    reports:['project','name','task','quantity','note'],
    requests:['project','name','quantity','unit','note','status','reviewNote'],
    inspections:['project','name','note','status','reviewNote']
};
const names = {name:'Tên',address:'Địa chỉ',leader:'Tổ trưởng',status:'Trạng thái',project:'Công trình',target:'Khối lượng mục tiêu',unit:'Đơn vị',note:'Ghi chú',quantity:'Khối lượng / số lượng',task:'Hạng mục',minStock:'Ngưỡng cảnh báo tồn kho',reviewNote:'Nhận xét của quản trị viên'};
const descriptions = {
    dashboard:'Theo dõi tiến độ, tình trạng vật tư và công việc cần xử lý.',
    projects:'Quản lý công trình, vị trí, tổ trưởng và tiến độ.',
    tasks:'Theo dõi khối lượng mục tiêu và khối lượng thực hiện.',
    materials:'Theo dõi tồn kho và cảnh báo khi chạm ngưỡng.',
    workers:'Quản lý tổ đội và số lượng nhân công.',
    reports:'Ghi nhận khối lượng và hình ảnh thi công.',
    requests:'Tiếp nhận và xử lý đề nghị bổ sung vật tư.',
    inspections:'Quản lý yêu cầu và hình ảnh nghiệm thu.',
    scan:'Dùng camera hoặc hình ảnh mã QR để tra cứu dữ liệu.'
};
const picture = {dashboard:'dashboard',projects:'projects',tasks:'tasks',materials:'materials',workers:'workers',reports:'reports',requests:'requests',inspections:'inspections',scan:'scan'};
const page = document.body.dataset.page, content = document.querySelector('#content'), msg = document.querySelector('#message');
const dialog = document.querySelector('#detail-dialog'), dialogBody = document.querySelector('#dialog-body');
let user, messageTimer, chart, scanner;
let projects = [], tasks = [], users = [], stats = {progress:[]};
function el(tag,text,parent=content,cls='') { const e=document.createElement(tag); if(text!==undefined)e.textContent=text; if(cls)e.className=cls; parent.append(e); return e; }
function show(text,type='success') { clearTimeout(messageTimer); msg.hidden=false; msg.textContent=text; msg.className='notice '+type; if(type==='success')messageTimer=setTimeout(()=>{msg.hidden=true},5500); if(type==='error')msg.scrollIntoView({block:'nearest',behavior:'smooth'}); }
function safe(fn) { return async (...args)=>{try{return await fn(...args)}catch(e){show(e.message||'Có lỗi xảy ra. Vui lòng thử lại.','error')}}; }
function button(text,parent,fn,cls='') {const b=el('button',text,parent,cls); b.type='button'; b.onclick=safe(async(...args)=>{if(b.disabled)return;b.disabled=true;try{await fn(...args)}finally{b.disabled=false}});return b;}
function link(text,url,parent,cls='') {const a=el('a',text,parent,cls); a.href=url; return a;}
function num(x){return Number(x||0).toLocaleString('vi-VN',{maximumFractionDigits:2});}
function id(v){return typeof v==='object'&&v ? String(v._id||'') : String(v??'');}
function formatDate(v){return v&&!Number.isNaN(new Date(v).getTime())?new Date(v).toLocaleString('vi-VN'):'—';}
function states(k){return k==='projects'?['Đang thi công','Hoàn thành']:['requests','inspections'].includes(k)?['Chờ duyệt','Đã duyệt','Từ chối']:[];}
function badge(text,parent,tone='') {return el('span',text,parent,'badge '+tone);}
function statusTone(s){return ['Đã duyệt','Hoàn thành'].includes(s)?'good':s==='Từ chối'?'danger':'warn';}
function safePhoto(v){return typeof v==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v)&&v.length<=1800000;}
async function api(url,method='GET',data) {
    let r; try{r=await fetch('/api/'+url,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage.token||'')},...(data===undefined?{}:{body:JSON.stringify(data)})});}
    catch{throw Error('Không kết nối được máy chủ. Kiểm tra mạng và Backend.');}
    const d=await r.json().catch(()=>({}));
    if(r.status===401&&page!=='login'){sessionStorage.removeItem('token');requireLogin();throw Error('Phiên đăng nhập đã hết hạn');}
    if(!r.ok)throw Error(d.message||'Thao tác thất bại ('+r.status+')');
    return d;
}
function initTheme(){const b=document.querySelector('#theme');const apply=()=>{document.documentElement.dataset.theme=localStorage.getItem('sp-theme')==='dark'?'dark':'light';if(b)b.textContent=document.documentElement.dataset.theme==='dark'?'☀ Giao diện sáng':'🌙 Giao diện tối';}; apply();if(b)b.onclick=()=>{localStorage.setItem('sp-theme',document.documentElement.dataset.theme==='dark'?'light':'dark');apply();};}
function hero(){const panel=el('section',undefined,content,'hero hero-'+(picture[page]||'dashboard'));const copy=el('div',undefined,panel,'hero-copy');el('span',new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),copy,'hero-date');el('h2',page==='dashboard'?'Xin chào, '+user.name+'!':labels[page],copy);el('p',descriptions[page],copy);if(page==='dashboard'){const actions=el('div',undefined,copy,'actions');link('Xem công trình','/projects',actions,'button-link');link('Quét mã QR','/scan',actions,'button-link outline');}}
function rowField(parent,label,value){const row=el('div',undefined,parent,'fact');el('span',label,row,'muted');el('strong',String(value??'—'),row);}
function display(k,v){const src=k==='project'?projects:k==='task'?tasks:k==='leader'?users:[];return src.find(x=>id(x)===id(v))?.name??(typeof v==='object'&&v?v.name||v._id:v)??'—';}
function progressValue(k,row){const ps=stats.progress||[];if(k==='tasks')return ps.find(t=>id(t.id)===id(row));if(k==='projects'){const items=ps.filter(t=>id(t.project)===id(row));return {percent:items.length?Math.round(items.reduce((s,t)=>s+bounded(t.percent),0)/items.length):0,count:items.length};}return null;}
const bounded=v=>Math.max(0,Math.min(100,Number(v)||0));
function progressBar(parent,value,label='Tiến độ'){const wrap=el('div',undefined,parent,'progress-block'),top=el('div',undefined,wrap,'between');el('span',label,top);el('strong',num(value)+'%',top);const p=el('progress',undefined,wrap);p.max=100;p.value=bounded(value);p.setAttribute('aria-label',label);if(value>=100)p.className='complete';return wrap;}
function modal(title){dialogBody.replaceChildren();el('h2',title,dialogBody);if(!dialog.open)dialog.showModal();return dialogBody;}
document.querySelector('#close-dialog').onclick=()=>dialog.close();
function riverImage(k,row){
  const code = /^RS(0[1-9]|[1-7][0-9]|80)\b/i.exec(row.name||'');
  if(k==='tasks' && code) return '/images/riverside/RS'+code[1]+'.jpg';
  return '/images/pro-'+(picture[k]||'dashboard')+'.jpg';
}
function addRecordImage(parent,row,k,interactive=true){const image=el('img',undefined,parent,'record-image');const has=safePhoto(row.photo);image.src=has?row.photo:riverImage(k,row);image.alt=has?'Ảnh '+row.name:'Ảnh minh họa '+labels[k].toLowerCase();image.onerror=()=>{image.onerror=null;image.src='/images/construction.jpg';};image.loading='lazy';if(interactive){const b=button(has?'Xem ảnh lớn':'Ảnh minh họa',parent,()=>{const p=modal(has?'Ảnh: '+row.name:'Ảnh minh họa');const big=el('img',undefined,p,'large-image');big.src=image.src;big.alt=image.alt;},'photo-open');}return image;}
function downloadFile(url,name){const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();}
// Chỉ mở bản ghi nội bộ sau khi kiểm tra loại và ID.
function qrTarget(value) {
    const match = /^(projects|tasks|materials|workers|reports|requests|inspections):([a-f0-9]{24})$/i.exec(value || '');
    if (!match) return null;
    const key = match[1].toLowerCase(), recordId = match[2].toLowerCase();
    const query = '?sp=' + key + ':' + recordId;
    return {key, recordId, query, path:'/' + key + query};
}
function currentTarget() {
    return qrTarget(new URLSearchParams(location.search).get('sp'));
}
function requireLogin() {
    location.replace('/login' + (currentTarget()?.query || ''));
}
function decodeSiteQR(raw) {
    const value = String(raw).trim();
    if (/^SITEPROGRESS:/i.test(value)) return qrTarget(value.slice('SITEPROGRESS:'.length));
    try {
        const u = new URL(value);
        const target = qrTarget(u.searchParams.get('sp'));
        // Không chuyển trình duyệt tới địa chỉ lấy từ ảnh.
        if (/^https?:$/.test(u.protocol) && target && u.pathname === '/' + target.key) return target;
    } catch {}
    return null;
}
async function showQr(k,row){const d=await api('qr/'+k+'/'+id(row));const p=modal('Mã QR · '+row.name);const img=el('img',undefined,p,'qr-image');img.src=d.image;img.alt='Mã QR '+row.name;el('p','Quét bằng camera điện thoại rồi chạm vào liên kết. Nếu được yêu cầu, hãy đăng nhập để xem chi tiết.',p,'muted');const actions=el('div',undefined,p,'actions');button('Tải mã QR PNG',actions,()=>downloadFile(d.image,'SiteProgress-'+k+'-'+id(row)+'.png'));button('Sao chép mã',actions,async()=>{if(!navigator.clipboard)throw Error('Trình duyệt không hỗ trợ sao chép tự động');await navigator.clipboard.writeText(d.code);show('Đã sao chép mã QR');},'secondary');const code=el('input',undefined,p);code.value=d.code;code.readOnly=true;code.setAttribute('aria-label','Nội dung mã QR');}
async function openDetails(k,row){const r=await api(k+'/'+id(row));const p=modal(r.name);const pic=el('img',undefined,p,'large-image');pic.src=safePhoto(r.photo)?r.photo:riverImage(k,r);pic.alt=safePhoto(r.photo)?r.name:'Ảnh minh họa';pic.onerror=()=>{pic.onerror=null;pic.src='/images/construction.jpg';};for(const f of fields[k]){if(f==='name'||r[f]==null||r[f]==='')continue;rowField(p,names[f],display(f,r[f]));}if(r.createdAt)rowField(p,'Ngày tạo',formatDate(r.createdAt));let progress=progressValue(k,r);if(progress)progressBar(p,progress.percent);const actions=el('div',undefined,p,'actions');button('Mã QR',actions,()=>showQr(k,r));link('Mở trang '+labels[k].toLowerCase(),'/'+k,actions,'button-link secondary');if(k==='projects'){const related=await api('tasks?project='+id(r));if(!dialog.open||p.firstChild?.textContent!==r.name)return;el('h3','Hạng mục thuộc công trình',p);for(const t of related){const rline=el('div',undefined,p,'fact');el('span',t.name,rline);el('strong',num(progressValue('tasks',t)?.percent||0)+'%',rline);}if(!related.length)el('p','Chưa có hạng mục',p,'muted');}}
async function readPhoto(file){if(!file||!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))throw Error('Chọn ảnh JPG, PNG hoặc WebP');if(file.size>15*1024*1024)throw Error('Ảnh gốc tối đa 15 MB');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);let data=canvas.toDataURL('image/jpeg',.82);if(data.length>1800000)data=canvas.toDataURL('image/jpeg',.5);if(data.length>1800000)throw Error('Ảnh quá lớn, vui lòng chọn ảnh nhỏ hơn');return data;}finally{URL.revokeObjectURL(url);}}
function labeled(parent,label,tag='input'){const l=el('label',undefined,parent,'field');el('span',label,l);return el(tag,undefined,l);}
function option(select,value,text){const o=el('option',text,select);o.value=value;return o;}
function fillSelect(select,rows,placeholder){select.replaceChildren();option(select,'',placeholder);for(const row of rows)option(select,id(row),row.name);}
async function loginPage(){const shell=el('section',undefined,content,'login-shell');const story=el('div',undefined,shell,'login-story');el('span','SITEPROGRESS',story,'login-brand');el('h1','Quản lý tiến độ công trình',story);el('p','Công trình, vật tư, nhân công và báo cáo thi công trên cùng một hệ thống.',story);el('strong','Đoàn Mai Nhật Anh',story,'author');const form=el('form',undefined,shell,'login-form panel');el('h2','Đăng nhập',form);el('p','Sử dụng tài khoản quản trị viên hoặc tổ trưởng.',form,'muted');const email=labeled(form,'Email');email.type='email';email.required=true;email.autocomplete='username';email.placeholder='admin@site.vn';const password=labeled(form,'Mật khẩu');password.required=true;password.type='password';password.autocomplete='current-password';button('Hiện mật khẩu',form,()=>{password.type=password.type==='password'?'text':'password';toggle.textContent=password.type==='password'?'Hiện mật khẩu':'Ẩn mật khẩu';},'secondary small');const toggle=form.lastElementChild;const submit=el('button','Đăng nhập',form);submit.type='submit';form.onsubmit=safe(async e=>{e.preventDefault();submit.disabled=true;submit.textContent='Đang đăng nhập…';try{const d=await api('auth/login','POST',{email:email.value.trim(),password:password.value});sessionStorage.token=d.token;location.replace(currentTarget()?.path || '/dashboard');}finally{submit.disabled=false;submit.textContent='Đăng nhập';}});}
async function loadRefs(){[projects,tasks,stats]=await Promise.all([api('projects?compact=1'),api('tasks?compact=1'),api('dashboard')]);users=user.role==='admin'?await api('users'):[{_id:user.id||user._id,name:user.name}];}
function heading(parent,title,desc){const h=el('div',undefined,parent,'section-heading');el('h2',title,h);if(desc)el('p',desc,h,'muted');return h;}
async function dashboardPage(){stats=await api('dashboard');const cards=el('div',undefined,content,'stats-grid');for(const k of Object.keys(fields)){const a=link('','/'+k,cards,'stat-card panel');a.style.setProperty('--card-accent',colors[k]);const top=el('div',undefined,a,'between');el('span',labels[k],top);el('span',icons[k],top,'stat-icon');el('strong',num(stats[k]),a,'stat-number');el('span','Xem chi tiết →',a,'stat-link');}
    const attention=el('div',undefined,content,'attention-grid');for(const [k,txt,n] of [['materials','Vật tư chạm ngưỡng',stats.lowStock],['requests','Yêu cầu vật tư chờ duyệt',stats.pendingRequests],['inspections','Nghiệm thu chờ duyệt',stats.pendingInspections]]){const a=link('','/'+k,attention,'attention panel');el('span',txt,a);badge(num(n),a,Number(n)>0?'warn':'good');}
    const panels=el('div',undefined,content,'dashboard-panels');const chartPanel=el('section',undefined,panels,'panel chart-panel');heading(chartPanel,'Tiến độ từng hạng mục','Dựa trên tổng khối lượng các báo cáo đã lưu');const ps=stats.progress||[];if(ps.length&&window.Chart){const canvas=el('canvas',undefined,el('div',undefined,chartPanel,'chart-wrap'));canvas.setAttribute('aria-label','Biểu đồ tiến độ theo hạng mục');chart=new Chart(canvas,{type:'bar',data:{labels:ps.slice(0,12).map(t=>t.name),datasets:[{label:'% thực hiện',data:ps.slice(0,12).map(t=>t.percent),backgroundColor:ps.slice(0,12).map(t=>t.percent>=100?'#169766':'#f97316'),borderRadius:6}]},options:{color:getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(),indexAxis:'y',responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{beginAtZero:true,ticks:{callback:v=>v+'%'},suggestedMax:100}}}});}else{el('p',ps.length?'Biểu đồ chưa tải được. Xem thanh tiến độ bên dưới.':'Chưa có hạng mục để thống kê.',chartPanel,'muted');}if(ps.length>12)el('p','Biểu đồ hiển thị 12 hạng mục đầu; danh sách đầy đủ bên dưới.',chartPanel,'muted');
    const summary=el('section',undefined,panels,'panel summary-panel');heading(summary,'Tiến độ tổng hợp','Trung bình không trọng số của các hạng mục, tối đa 100% mỗi hạng mục');const average=ps.length?Math.round(ps.reduce((s,t)=>s+bounded(t.percent),0)/ps.length):0;const ring=el('div',undefined,summary,'ring');ring.style.setProperty('--percent',average+'%');el('strong',average+'%',ring);rowField(summary,'Hạng mục hoàn thành',ps.filter(t=>t.percent>=100).length+' / '+ps.length);rowField(summary,'Công trình hoàn thành',num(stats.completedProjects));
    heading(content,'Chi tiết tiến độ');const progressList=el('div',undefined,content,'record-grid');if(!ps.length)el('p','Chưa có dữ liệu tiến độ.',progressList,'empty');for(const task of ps){const a=el('article',undefined,progressList,'panel progress-card');el('h3',task.name,a);rowField(a,'Khối lượng đã thực hiện',num(task.actual)+' / '+num(task.target)+' '+(task.unit||''));progressBar(a,task.percent);}}
function makeCsv(rows){const keys=fields[page];const clean=v=>{let s=String(v??'');if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};const lines=[keys.map(k=>clean(names[k])).join(','),...rows.map(r=>keys.map(k=>clean(display(k,r[k]))).join(','))];const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));downloadFile(url,'SiteProgress-'+page+'.csv');setTimeout(()=>URL.revokeObjectURL(url),2000);}
async function managementPage(){await loadRefs();const admin=user.role==='admin',can=admin||['reports','requests','inspections'].includes(page);let edit=null,photoValue='',photoChanged=false,photoBusy=false,form,formTitle,saveButton,preview,photoHint,fileInput,inputs={},requestVersion=0,shown=[];
    const top=el('div',undefined,content,'management-top');heading(top,'Danh sách '+labels[page].toLowerCase(),'Tìm kiếm, tra cứu QR và xem thông tin chi tiết.');if(can)button('+ Thêm mới',top,()=>{resetForm();form.scrollIntoView({behavior:'smooth',block:'start'});inputs[fields[page][0]]?.focus();});
    if(can){form=el('form',undefined,content,'panel management-form');formTitle=el('h2','Thêm '+labels[page].toLowerCase(),form);const grid=el('div',undefined,form,'form-grid');
        for(const k of fields[page]){if(!admin&&['status','reviewNote'].includes(k))continue;const select=['project','task','leader','status'].includes(k);const input=labeled(grid,names[k],select?'select':['note','reviewNote'].includes(k)?'textarea':'input');inputs[k]=input;
            if(select){if(k==='project')fillSelect(input,projects,'Chọn công trình');if(k==='task')fillSelect(input,[],'Chọn hạng mục');if(k==='leader')fillSelect(input,users,'Chọn tổ trưởng');if(k==='status')for(const s of states(page))option(input,s,s);}
            else if(['target','quantity','minStock'].includes(k)){input.type='number';input.min=0;input.max=1e9;input.step='any';if(k==='minStock')input.value='0';}else input.maxLength=500;
            input.required=!['note','reviewNote','minStock'].includes(k);
        }
        function updateTasks(selected=''){if(inputs.task){fillSelect(inputs.task,tasks.filter(t=>id(t.project)===inputs.project.value),'Chọn hạng mục');inputs.task.value=selected;}}
        if(inputs.project)inputs.project.onchange=()=>updateTasks();
        const photoPanel=el('div',undefined,form,'photo-panel');const photoGroup=el('div',undefined,photoPanel);fileInput=labeled(photoGroup,'Ảnh thực tế (JPG, PNG, WebP)');fileInput.type='file';fileInput.accept='image/jpeg,image/png,image/webp';photoHint=el('p','Ảnh sẽ được nén và lưu chung với bản ghi.',photoGroup,'muted');preview=el('img',undefined,photoPanel,'preview-img');preview.hidden=true;preview.alt='Ảnh xem trước';fileInput.onchange=safe(async()=>{if(!fileInput.files[0]||photoBusy)return;photoBusy=true;fileInput.disabled=true;saveButton.disabled=true;photoHint.textContent='Đang xử lý ảnh…';try{photoValue=await readPhoto(fileInput.files[0]);photoChanged=true;preview.src=photoValue;preview.hidden=false;photoHint.textContent='Ảnh đã sẵn sàng. Bấm Lưu để cập nhật.';}catch(e){fileInput.value='';photoHint.textContent='Không thể đọc ảnh mới; ảnh trước đó được giữ nguyên.';throw e;}finally{photoBusy=false;fileInput.disabled=false;saveButton.disabled=false;}});
        button('Bỏ ảnh',photoGroup,()=>{if(photoBusy)return;photoChanged=true;photoValue='';preview.hidden=true;preview.removeAttribute('src');fileInput.value='';photoHint.textContent='Ảnh sẽ được bỏ khi lưu.';},'secondary small');
        const actions=el('div',undefined,form,'actions');saveButton=el('button','Lưu dữ liệu',actions);saveButton.type='submit';button('Hủy / tạo mới',actions,()=>{if(!photoBusy)resetForm();},'secondary');
        function resetForm(){edit=null;form.reset();if(inputs.project)inputs.project.disabled=false;if(inputs.minStock)inputs.minStock.value='0';updateTasks();photoChanged=false;photoValue='';preview.hidden=true;preview.removeAttribute('src');photoHint.textContent='Ảnh sẽ được nén và lưu chung với bản ghi.';formTitle.textContent='Thêm '+labels[page].toLowerCase();saveButton.textContent='Lưu dữ liệu';}
        form.onsubmit=safe(async e=>{e.preventDefault();if(photoBusy)return;const data={};for(const [key,input] of Object.entries(inputs)){const value=input.value.trim();if(input.type==='number'){if(value===''&&key==='minStock'){data[key]=0;continue;}if(value===''||!Number.isFinite(Number(value))||Number(value)<0)throw Error('Nhập số hợp lệ cho '+names[key]);data[key]=Number(value);}else data[key]=value;}if(photoChanged)data.photo=photoValue;saveButton.disabled=true;const editing=Boolean(edit);try{await api(page+(edit?'/'+edit:''),edit?'PUT':'POST',data);resetForm();await loadRefs();if(inputs.project)fillSelect(inputs.project,projects,'Chọn công trình');if(inputs.leader)fillSelect(inputs.leader,users,'Chọn tổ trưởng');await load();show(editing?'Đã cập nhật dữ liệu.':'Đã thêm dữ liệu.');}finally{saveButton.disabled=false;}});
        // Giữ các hàm hỗ trợ chỉnh sửa cho danh sách.
        form.resetEditor=resetForm;
        form.editRecord=r=>{if(photoBusy)return;edit=id(r);for(const [k,i] of Object.entries(inputs)){if(k==='task')continue;i.value=['project','leader'].includes(k)?id(r[k]):String(r[k]??(k==='minStock'?0:''));}if(inputs.project)inputs.project.disabled=true;updateTasks(id(r.task));photoChanged=false;photoValue=safePhoto(r.photo)?r.photo:'';fileInput.value='';preview.hidden=!photoValue;if(photoValue)preview.src=photoValue;else preview.removeAttribute('src');photoHint.textContent='Chọn ảnh mới để thay ảnh hiện tại.';formTitle.textContent='Chỉnh sửa · '+r.name;saveButton.textContent='Lưu thay đổi';form.scrollIntoView({behavior:'smooth',block:'start'});};
    }
    function resetForm(){if(form)form.resetEditor();}
    const toolbar=el('section',undefined,content,'panel filter-toolbar');const search=labeled(toolbar,'Tìm theo tên');search.type='search';search.placeholder='Nhập tên cần tìm…';const projectFilter=page==='projects'?null:labeled(toolbar,'Công trình','select');if(projectFilter)fillSelect(projectFilter,projects,'Tất cả công trình');const statusFilter=states(page).length?labeled(toolbar,'Trạng thái','select'):null;if(statusFilter){option(statusFilter,'','Tất cả trạng thái');for(const s of states(page))option(statusFilter,s,s);}const sort=labeled(toolbar,'Sắp xếp','select');option(sort,'','Mới nhất');option(sort,'az','Tên A–Z');option(sort,'za','Tên Z–A');const lowFilter=page==='materials'?labeled(toolbar,'Tồn kho','select'):null;if(lowFilter){option(lowFilter,'','Tất cả');option(lowFilter,'low','Cần bổ sung');}
    const toolbarActions=el('div',undefined,toolbar,'actions');button('Làm mới',toolbarActions,async()=>{search.value='';if(projectFilter)projectFilter.value='';if(statusFilter)statusFilter.value='';if(lowFilter)lowFilter.value='';sort.value='';await loadRefs();if(projectFilter)fillSelect(projectFilter,projects,'Tất cả công trình');await load();},'secondary');button('Xuất CSV',toolbarActions,()=>makeCsv(shown),'secondary');button('In danh sách',toolbarActions,()=>window.print(),'secondary');
    const result=el('p','',content,'result-count');const list=el('section',undefined,content,'record-grid');
    async function load(){const version=++requestVersion;result.textContent='Đang tải dữ liệu…';const params=new URLSearchParams();if(search.value.trim())params.set('q',search.value.trim());if(projectFilter?.value)params.set('project',projectFilter.value);if(statusFilter?.value)params.set('status',statusFilter.value);let rows=await api(page+'?'+params);if(version!==requestVersion)return;if(lowFilter?.value==='low')rows=rows.filter(r=>r.quantity<=(r.minStock??0));if(sort.value)rows.sort((a,b)=>a.name.localeCompare(b.name,'vi')*(sort.value==='az'?1:-1));shown=rows;list.replaceChildren();result.textContent='Hiển thị '+rows.length+' bản ghi (tối đa 200 theo API)';
        if(!rows.length){el('div','Chưa có dữ liệu phù hợp.',list,'panel empty');return;}
        for(const r of rows){const card=el('article',undefined,list,'panel record-card');const media=el('div',undefined,card,'record-media');addRecordImage(media,r,page);const body=el('div',undefined,card,'record-body');const title=el('div',undefined,body,'record-title');el('h3',r.name,title);if(r.status)badge(r.status,title,statusTone(r.status));if(page==='materials'&&r.quantity<=(r.minStock??0))badge('Cần bổ sung',title,'danger');
            for(const k of fields[page]){if(['name','status'].includes(k))continue;const v=r[k]??(k==='minStock'?0:null);if(v==null||v==='')continue;rowField(body,names[k],display(k,v));}if(r.createdAt)el('p','Ngày tạo: '+formatDate(r.createdAt),body,'muted small-text');
            const progress=progressValue(page,r);if(progress)progressBar(body,progress.percent,page==='projects'?'Tiến độ trung bình':'Tiến độ hạng mục');if(page==='tasks'&&progress)rowField(body,'Khối lượng thực hiện',num(progress.actual)+' '+(r.unit||''));
            const actions=el('div',undefined,body,'actions card-actions');button('Chi tiết',actions,()=>openDetails(page,r),'secondary');button('▣ Mã QR',actions,()=>showQr(page,r),'secondary');
            const mayEdit=can&&(admin||!r.status||r.status==='Chờ duyệt');if(mayEdit){button('Sửa',actions,()=>form.editRecord(r),'edit-btn');button('Xóa',actions,async()=>{if(!confirm('Xóa "'+r.name+'"? Thao tác không thể hoàn tác.'))return;await api(page+'/'+id(r),'DELETE');if(edit===id(r))resetForm();await loadRefs();await load();show('Đã xóa dữ liệu.');},'delete-btn');}
            if(admin&&['requests','inspections'].includes(page)&&r.status==='Chờ duyệt'){const review=el('div',undefined,body,'actions review-actions');for(const s of ['Đã duyệt','Từ chối'])button(s,review,async()=>{if(!confirm(s+' yêu cầu này?'))return;await api(page+'/'+id(r),'PUT',{status:s});await loadRefs();await load();show('Đã cập nhật trạng thái.');},s==='Đã duyệt'?'good-btn':'delete-btn');}
        }
    }
    let timer;search.oninput=()=>{clearTimeout(timer);timer=setTimeout(safe(load),300);};for(const i of [projectFilter,statusFilter,sort,lowFilter])if(i)i.onchange=safe(load);await load();
}
async function scanPage(){await loadRefs();const panel=el('section',undefined,content,'panel scan-panel');heading(panel,'Tra cứu bằng mã QR','Quét mã đã tạo từ các công trình, hạng mục, vật tư, tổ đội và báo cáo.');const area=el('div',undefined,panel,'scanner-area');area.id='qr-reader';const actions=el('div',undefined,panel,'actions');let running=false;
    async function lookup(code){
        const target=decodeSiteQR(code);
        if(!target) throw Error('Mã không thuộc hệ thống SiteProgress');
        await openDetails(target.key,{_id:target.recordId});
    }
    function instance(){if(!window.Html5Qrcode)throw Error('Thư viện quét QR chưa tải được. Kiểm tra npm install html5-qrcode.');if(!scanner)scanner=new Html5Qrcode('qr-reader');return scanner;}
    async function stop(){if(running&&scanner){running=false;try{await scanner.stop()}catch{};try{scanner.clear()}catch{}}}
    button('Bật camera',actions,async()=>{if(running)return;if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('Camera cần localhost hoặc HTTPS và quyền truy cập camera.');const reader=instance();let found=false;await reader.start({facingMode:{ideal:'environment'}},{fps:10,qrbox:{width:220,height:220}},async code=>{if(found)return;found=true;setTimeout(async()=>{await stop();await safe(()=>lookup(code))();},250);},()=>{});running=true;},'');
    button('Dừng camera',actions,stop,'secondary');const file=labeled(panel,'Hoặc tải ảnh chứa mã QR');file.type='file';file.accept='image/*';file.onchange=safe(async()=>{if(!file.files[0])return;await stop();const reader=instance();try{const code=await reader.scanFile(file.files[0],true);await lookup(code);}finally{file.value='';}});const form=el('form',undefined,panel,'qr-manual');const input=labeled(form,'Hoặc nhập nội dung mã QR');input.placeholder='SITEPROGRESS:projects:…';input.required=true;const submit=el('button','Tra cứu',form);submit.type='submit';form.onsubmit=safe(async e=>{e.preventDefault();await stop();await lookup(input.value);});window.addEventListener('pagehide',()=>{stop();});}
async function start(){initTheme();if(page==='login'){await loginPage();return;}if(!sessionStorage.token){requireLogin();return;}user=await api('profile');document.querySelector('#title').textContent=labels[page]||'SiteProgress';document.querySelector('#profile-name').textContent=user.name;document.querySelector('#profile-role').textContent=user.role==='admin'?'Quản trị viên':'Tổ trưởng';document.querySelector('#avatar').textContent=user.name.trim().split(/\s+/).slice(-2).map(x=>x[0]).join('');document.querySelector('#logout').onclick=()=>{if(confirm('Đăng xuất khỏi SiteProgress?')){sessionStorage.removeItem('token');location.href='/login';}};const nav=document.querySelector('#nav');for(const [k,v] of Object.entries(labels)){const a=link('','/'+k,nav,page===k?'active':'');el('span',icons[k],a,'nav-icon');el('span',v,a);if(page===k)a.setAttribute('aria-current','page');}hero();if(page==='dashboard')await dashboardPage();else if(page==='scan')await scanPage();else if(fields[page]){
        await managementPage();
        const target=currentTarget();
        if(target?.key===page) await openDetails(page,{_id:target.recordId});
    }}
safe(start)();
