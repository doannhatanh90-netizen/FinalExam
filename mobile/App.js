import React, {useEffect, useRef, useState} from 'react'
import {View, Text, TextInput, Pressable, ScrollView, FlatList, Image, ImageBackground,
  StyleSheet, ActivityIndicator, RefreshControl, Alert, KeyboardAvoidingView,
  StatusBar, Platform, BackHandler, Keyboard} from 'react-native'
import * as SecureStore from 'expo-secure-store'
import * as ImagePicker from 'expo-image-picker'
import {sampleImage} from './thumbs'
import {api} from './services/api'
import {icons} from './icons'

const navy='#10283F', orange='#FF843D', ink='#142E45', dim='#526B80', paper='#F2F5F9'
const modules={
  projects:['Công trình','Building2','#1666AA',require('./siteArt/pro-projects.jpg')],
  tasks:['Hạng mục','ListChecks','#6051AE',require('./siteArt/pro-tasks.jpg')],
  materials:['Vật tư','Boxes','#AB4B12',require('./siteArt/pro-materials.jpg')],
  workers:['Nhân công','UsersRound','#08776F',require('./siteArt/pro-workers.jpg')],
  reports:['Báo cáo tiến độ','ChartNoAxesCombined','#17784D',require('./siteArt/pro-reports.jpg')],
  requests:['Thiếu vật tư','TriangleAlert','#AE392B',require('./siteArt/pro-requests.jpg')],
  inspections:['Nghiệm thu','ClipboardCheck','#285698',require('./siteArt/pro-inspections.jpg')]
}
const create={reports:'Báo cáo',requests:'Yêu cầu vật tư',inspections:'Phiếu nghiệm thu'}
const tabs=[['home','House','Tổng quan'],['projects','Building2','Công trình'],['reports','ChartNoAxesCombined','Báo cáo'],['account','UserRound','Tài khoản']]
const normalize=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim()
const num=n=>Number(n||0).toLocaleString('vi-VN')
const progress=(list,id)=>{
  const items=list.filter(t=>t.project===id)
  return items.length?Math.round(items.reduce((a,t)=>a+Math.min(100,t.percent||0),0)/items.length):0
}
function RecordPhoto({kind,record,token,large=false}){
  const sample=sampleImage(kind,record)
  const id=record._id
  const changed=record.updatedAt && record.updatedAt!==record.createdAt
  const fetchPhoto=!large && !record.photo && !!id && (!sample||changed)
  const [saved,setSaved]=useState(null)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let active=true
    if(fetchPhoto)api(kind+'/'+id,token).then(row=>{
      if(active&&row?.photo)setSaved(row.photo)
    }).catch(()=>{})
    return ()=>{active=false}
  },[fetchPhoto,kind,id,token,record.updatedAt])
  const uri=record.photo||saved
  const source=uri?{uri}:sample
  const size=large?s.photo:{width:72,height:78,borderRadius:14,backgroundColor:paper}
  if(source&&!failed)return <Image source={source} style={size} resizeMode={large&&uri?'contain':'cover'}
    onError={()=>setFailed(true)} accessibilityLabel={record.name}/>
  const label=String(record.name||'').replace(/^Tổ\s+/i,'').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()
  const code=String(id||'').slice(-5).toUpperCase()
  const colors=['#18586B','#8C441E','#3E518C','#21674F','#62488C','#8C3448']
  const hash=Array.from(String(id||record.name)).reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,0)
  return <View style={[size,{backgroundColor:colors[hash%colors.length],alignItems:'center',justifyContent:'center',gap:4}]}>
    <Text style={{fontSize:large?36:21,fontWeight:'800',color:'white'}}>{label}</Text>
    <Text style={{fontSize:11,color:'white'}}>{code}</Text>
  </View>
}
function Icon({name,size=22,color=ink}){
  return <Image source={icons[name]} style={{width:size,height:size,tintColor:color}}/>
}
function Tap({children,style,onPress,disabled,label}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({pressed})=>[style,{opacity:disabled ? .5 : pressed ? .68 : 1}]}>{children}</Pressable>
}
function Button({title,icon,onPress,light,danger,disabled}){
  const color=danger?'#A33130':ink
  return <Tap disabled={disabled} onPress={onPress} style={[s.row,s.btn,{backgroundColor:danger?'#FCE9E7':light?'#EAF0F6':orange}]}>
    {icon&&<Icon name={icon} color={color} size={20}/>}<Text style={[s.bold,{color}]}>{title}</Text>
  </Tap>
}
function Field({label,icon,secret,number,value,onChangeText,placeholder,multi,email}){
  const [show,set]=useState(false)
  const [focus,focusOn]=useState(false)
  return <View style={{gap:7}}>
    {!!label&&<Text style={s.bold}>{label}</Text>}
    <View style={[s.row,s.input,focus&&{borderColor:'#DC661F'}]}>
      {icon&&<Icon name={icon} color={dim} size={20}/>}
      <TextInput style={[s.entry,multi&&{minHeight:88,textAlignVertical:'top'}]} placeholderTextColor="#718298"
        onFocus={()=>focusOn(true)} onBlur={()=>focusOn(false)} placeholder={placeholder} accessibilityLabel={label||placeholder}
        value={String(value??'')} onChangeText={onChangeText} secureTextEntry={secret&&!show}
        autoCapitalize={email||secret?'none':'sentences'} autoCorrect={false} multiline={multi}
        keyboardType={number?'decimal-pad':email?'email-address':'default'} maxLength={secret?undefined:500}/>
      {secret&&<Tap style={s.touch} label={show?'Ẩn mật khẩu':'Hiện mật khẩu'} onPress={()=>set(!show)}><Icon name={show?'EyeOff':'Eye'} color={dim}/></Tap>}
    </View>
  </View>
}
function Bar({value=0,dark}){
  return <View style={{gap:8}}>
    <View style={s.row}><Text style={[s.small,{flex:1,color:dark?'#EFF5FF':dim}]}>Tiến độ</Text>
      <Text style={[s.bold,{color:dark?'white':ink}]}>{num(value)}%</Text></View>
    <View style={{height:8,borderRadius:8,backgroundColor:dark?'#FFFFFF40':'#E1E8EF',overflow:'hidden'}}>
      <View style={{height:8,width:Math.min(100,Math.max(0,value))+'%',backgroundColor:value>=100?'#23B98A':orange,borderRadius:8}}/>
    </View>
  </View>
}
function Banner({login,project,stats,onPress}){
  return <ImageBackground source={login?require('./siteArt/pro-login.jpg'):project?.photo?{uri:project.photo}:require('./siteArt/pro-dashboard.jpg')}
      style={{backgroundColor:navy,borderRadius:login?0:23,overflow:'hidden'}}>
    <View style={{padding:20,gap:10,backgroundColor:'#081F37A8',minHeight:login?266:194,justifyContent:'flex-end',paddingBottom:login?46:20}}>
      {login?<><View style={[s.row,{marginBottom:25}]}><View style={s.mark}><Icon name="HardHat" size={28}/></View>
        <Text style={[s.title,{color:'white'}]}>Site<Text style={{color:orange}}>Progress</Text></Text></View>
        <Text style={s.whiteTitle}>Quản lý tiến độ{ '\n' }công trình</Text>
        <Text style={{color:'white',fontSize:16}}>Đoàn Mai Nhật Anh</Text></>:
        <Tap onPress={onPress} style={{gap:14}}>
          <View style={s.row}><Text style={[s.kicker,{color:'#FFB47F',flex:1}]}>{project.status?.toUpperCase()||'CÔNG TRÌNH'}</Text><Icon name="ArrowRight" color="white"/></View>
          <Text style={s.whiteTitle}>{project.name}</Text>
          <Bar dark value={progress(stats.progress||[],project._id)}/>
        </Tap>}
    </View>
  </ImageBackground>
}
function Picker({label,list,value,onPick}){
  const [open,show]=useState(false),[query,Q]=useState('')
  const current=list.find(x=>x._id===value)
  const found=list.filter(x=>normalize(x.name).includes(normalize(query)))
  return <View style={{gap:9}}>
    <Text style={s.bold}>{label}</Text>
    <Tap style={[s.row,s.input]} onPress={()=>show(!open)}><Text style={[s.text,{flex:1}]}>{current?.name||'Chọn từ danh sách'}</Text>
      <Icon name={open?'X':'ChevronRight'}/></Tap>
    {open&&<>
      <Field icon="Search" placeholder="Tìm theo tên hoặc mã" value={query} onChangeText={Q}/>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:225}}>
        {!found.length&&<Text style={s.small}>Không có lựa chọn phù hợp</Text>}
        {found.map(x=><Tap key={x._id} style={[s.row,s.line]} onPress={()=>{onPick(x._id);show(false);Q('');Keyboard.dismiss()}}>
          <Text style={[s.text,{flex:1}]}>{x.name}</Text>{x._id===value&&<Icon name="Check"/>}
        </Tap>)}
      </ScrollView>
    </>}
  </View>
}
export default function App(){
  const [token,T]=useState(''),[user,U]=useState(null),[page,P]=useState('home')
  const [email,E]=useState('leader@site.vn'),[password,W]=useState('')
  const [busy,B]=useState(true),[error,X]=useState(''),[stats,D]=useState({})
  const [rows,R]=useState([]),[projects,J]=useState([]),[tasks,K]=useState([])
  const [filter,H]=useState(''),[query,Q]=useState(''),[selected,S]=useState(null),[form,F]=useState(null),[qr,Z]=useState('')
  const lock=useRef(false)
  const active=modules[page],editable=!!create[page],ps=stats.progress||[]
  const projectName=id=>projects.find(p=>p._id===id)?.name||''
  const canEdit=r=>editable&&(user?.role==='admin'||!r.status||r.status==='Chờ duyệt')
  const reset=()=>{
    T('');U(null);W('');R([]);J([]);K([]);D({});S(null);F(null);P('home');Z('');Q('');H('')
  }
  async function run(fn){
    if(lock.current)return
    lock.current=true;B(true);X('')
    try{await fn()}catch(e){
      if(e.status===401&&token){
        reset();await SecureStore.deleteItemAsync('token').catch(()=>{})
        X('Phiên đã hết hạn. Vui lòng đăng nhập lại.')
      }else X(e.message||'Hãy kiểm tra kết nối mạng.')
    }finally{lock.current=false;B(false)}
  }
  async function load(k=page,t=token){
    const get=key=>api(key,t)
    const [profile,counts,sites,items]=await Promise.all([get('profile'),get('dashboard'),get('projects?compact=1'),
      modules[k]&&k!=='projects'?get(k+'?compact=1'):Promise.resolve([])])
    U(profile);D(counts);J(sites);K(counts.progress.map(x=>({...x,_id:x.id})));R(k==='projects'?sites:items)
  }
  useEffect(()=>{run(async()=>{
    const saved=await SecureStore.getItemAsync('token')
    if(saved) T(saved)
  })},[])
  useEffect(()=>{if(token)run(()=>load())},[page,token])
  const login=()=>run(async()=>{
    Keyboard.dismiss()
    if(!email.trim()||!password)throw Error('Nhập email và mật khẩu để tiếp tục.')
    const d=await api('auth/login','', 'POST',{email:email.trim(),password})
    await SecureStore.setItemAsync('token',d.token)
    U(d.user);W('');T(d.token)
  })
  const logout=()=>run(async()=>{await SecureStore.deleteItemAsync('token');reset()})
  const clear=()=>{S(null);F(null);Z('');X('');Keyboard.dismiss()}
  const go=(key,id='')=>{
    if(lock.current)return
    clear();H(id);Q('')
    if(key!==page){R([]);P(key)}else run(()=>load())
  }
  const back=()=>{
    if(lock.current)return
    if(form)Alert.alert('Bỏ thay đổi?', 'Nội dung chưa lưu sẽ bị mất.',[{text:'Tiếp tục viết'},{text:'Bỏ thay đổi',style:'destructive',onPress:()=>{F(null);X('')}}])
    else if(selected)clear()
    else go('home')
  }
  useEffect(()=>{
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(!token||page==='home')return false
      back();return true
    })
    return ()=>sub.remove()
  })
  const show=r=>run(async()=>{const record=await api(page+'/'+r._id,token);S(record);Z('')})
  const change=(key,value)=>F(old=>({...old,[key]:value}))
  const camera=()=>run(async()=>{
    const permission=await ImagePicker.requestCameraPermissionsAsync()
    if(!permission.granted)throw Error('Hãy cấp quyền camera trong Cài đặt của điện thoại.')
    const result=await ImagePicker.launchCameraAsync({mediaTypes:['images'],quality:0.25,base64:true})
    if(result.canceled)return
    const raw=result.assets[0]?.base64
    if(!raw||raw.length>1799977)throw Error('Ảnh quá lớn hoặc không đọc được. Hãy chụp lại.')
    change('photo','data:image/jpeg;base64,'+raw)
  })
  const save=()=>run(async()=>{
    const {_id,name,note,project,task,quantity,unit,photo}=form
    if(!name?.trim()||!project)throw Error('Nhập tiêu đề và chọn công trình.')
    const body={name:name.trim(),project,note:note?.trim()||''}
    if(page!=='inspections'){
      const input=String(quantity??'').trim().replace(',','.')
      if(!input||!Number.isFinite(+input)||+input<0)throw Error('Nhập số lượng hợp lệ từ 0 trở lên.')
      body.quantity=+input
    }
    if(page==='reports'){
      if(!task)throw Error('Bạn chưa chọn hạng mục.')
      body.task=task
      if(photo)body.photo=photo
    }
    if(page==='requests'){
      if(!unit?.trim())throw Error('Nhập đơn vị tính.')
      body.unit=unit.trim()
    }
    await api(page+(_id?'/'+_id:''),token,_id?'PUT':'POST',body)
    clear();Q('');H(project);Alert.alert('Đã lưu',body.name);await load()
  })
  const remove=()=>Alert.alert('Xóa nội dung?',selected.name,[{text:'Hủy'},{text:'Xóa',style:'destructive',onPress:()=>run(async()=>{
    await api(page+'/'+selected._id,token,'DELETE');clear();await load()
  })}])
  const list=rows.filter(r=>(!filter||r.project===filter)&&normalize([r.name,r.address,r.note,r.status,projectName(r.project)].join(' ')).includes(normalize(query)))
  const project=projects.find(p=>p.status==='Đang thi công')||projects[0]
  const role=user?.role==='admin'?'Quản trị viên':'Tổ trưởng'
  const home=<>
    <View style={s.row}><View style={{flex:1,gap:5}}><Text style={s.small}>Xin chào,</Text>
      <Text style={s.title}>{user?.name||'SiteProgress'}</Text></View>
      <Tap label="Tài khoản" style={s.avatar} onPress={()=>go('account')}><Icon name="UserRound" color="white"/></Tap></View>
    {project&&<Banner project={project} stats={stats} onPress={()=>go('tasks',project._id)}/>}
    <Text style={s.title}>Cần xử lý</Text>
    <View style={[s.row,{alignItems:'stretch'}]}>
      {[['materials','Sắp hết','lowStock'],['requests','Yêu cầu chờ','pendingRequests'],['inspections','Chờ nghiệm thu','pendingInspections']].map(([k,label,count])=>
        <Tap key={k} style={[s.card,{flex:1,padding:12,gap:6}]} onPress={()=>go(k)}>
          <Icon name={modules[k][1]} color={modules[k][2]}/><Text style={s.title}>{stats[count]??'–'}</Text><Text style={s.small}>{label}</Text>
        </Tap>)}
    </View>
    <Text style={s.title}>Quản lý công trường</Text>
    <View style={[s.card,{gap:0,paddingVertical:3}]}>
      {Object.entries(modules).map(([key,[title,icon,color]])=>
        <Tap key={key} style={[s.line,s.row]} onPress={()=>go(key)}>
          <View style={[s.badge,{backgroundColor:color+'15'}]}><Icon name={icon} color={color}/></View>
          <Text style={[s.bold,{flex:1}]}>{title}</Text><Text style={s.bold}>{stats[key]??'–'}</Text><Icon name="ChevronRight" size={17} color={dim}/>
        </Tap>)}
    </View>
  </>
  const editor=form&&<View style={s.card}>
    <Field label="Tiêu đề" value={form.name} onChangeText={v=>change('name',v)}/>
    {form._id?<Text style={s.text}>{projectName(form.project)}</Text>:
      <Picker label="Công trình" list={projects} value={form.project} onPick={id=>F({...form,project:id,task:''})}/>}
    {page==='reports'&&<Picker label="Hạng mục" list={tasks.filter(x=>x.project===form.project)} value={form.task} onPick={id=>change('task',id)}/>}
    {page!=='inspections'&&<Field label={page==='reports'?'Khối lượng thực hiện':'Số lượng'} number value={form.quantity} onChangeText={v=>change('quantity',v)}/>}
    {page==='requests'&&<Field label="Đơn vị tính" value={form.unit} onChangeText={v=>change('unit',v)}/>}
    <Field label="Ghi chú" multi value={form.note} onChangeText={v=>change('note',v)}/>
    {page==='reports'&&<><Button light title="Chụp ảnh hiện trường" icon="Camera" onPress={camera}/>
      {!!form.photo&&<Image source={{uri:form.photo}} style={s.photo}/>}</>}
    <Button title="Lưu" icon="Check" disabled={busy} onPress={save}/><Button title="Hủy" light onPress={back}/>
  </View>
  function detail(r){
    const task=ps.find(t=>t.id===(page==='tasks'?r._id:r.task))
    const fields=[['Công trình',projectName(r.project)],['Hạng mục',page==='reports'?task?.name:null],
      ['Địa chỉ',r.address],['Trạng thái',r.status],['Mục tiêu',r.target],['Đã thực hiện',page==='tasks'?task?.actual:null],
      ['Số lượng',r.quantity],['Đơn vị',r.unit||task?.unit],['Tồn tối thiểu',r.minStock],['Ghi chú',r.note],['Ý kiến duyệt',r.reviewNote],
      ['Ngày tạo',r.createdAt?new Date(r.createdAt).toLocaleDateString('vi-VN'):null]]
    return <View style={s.card}>
      <RecordPhoto key={r._id} kind={page} record={r} token={token} large/>
      {!r.photo&&sampleImage(page,r)&&<Text style={s.small}>Ảnh minh họa</Text>}
      <Text style={s.title}>{r.name}</Text>
      {page==='projects'&&<Bar value={progress(ps,r._id)}/>}
      {page==='tasks'&&<Bar value={task?.percent}/>}
      {fields.map(([label,v])=>v!=null&&v!==''?<View key={label} style={{gap:4}}>
        <Text style={s.small}>{label}</Text><Text style={s.text}>{typeof v==='number'?num(v):v}</Text>
      </View>:null)}
      {page==='projects'&&<Button title="Xem hạng mục" icon="ListChecks" onPress={()=>go('tasks',r._id)}/>}
      <Button light title={qr?'Ẩn mã QR':'Hiện mã QR'} icon="QrCode" onPress={()=>qr?Z(''):run(async()=>Z((await api('qr/'+page+'/'+r._id,token)).image))}/>
      {!!qr&&<Image style={{width:220,height:220,alignSelf:'center'}} source={{uri:qr}}/>}
      {canEdit(r)&&<><Button title="Chỉnh sửa" icon="Pencil" onPress={()=>F({...r})}/><Button title="Xóa" danger icon="Trash2" onPress={remove}/></>}
    </View>
  }
  function item({item:r}){
    const task=ps.find(t=>t.id===r._id)
    return <Tap style={s.card} onPress={()=>show(r)}>
      <View style={s.row}>
        <RecordPhoto key={r._id+String(r.updatedAt)} kind={page} record={r} token={token}/>
        <View style={{flex:1,gap:6}}>
          <Text style={s.bold}>{r.name}</Text>
          <Text style={s.small}>{r.address||projectName(r.project)}</Text>
          {!!r.status&&<Text style={[s.small,{color:modules[page][2],fontWeight:'700'}]}>{r.status}</Text>}
          {r.quantity!=null&&<Text style={s.bold}>{num(r.quantity)} {r.unit||(page==='workers'?'người':ps.find(t=>t.id===r.task)?.unit)}</Text>}
          {page==='materials'&&r.quantity<=(r.minStock||0)&&<Text style={{color:'#A33130'}}>Chạm ngưỡng tồn</Text>}
        </View><Icon name="ChevronRight" color={dim} size={18}/>
      </View>
      {page==='projects'&&<Bar value={progress(ps,r._id)}/>}
      {page==='tasks'&&<Bar value={task?.percent}/>}
    </Tap>
  }
  const isList=!!active&&!form&&!selected
  const nav=token&&!form&&!selected?<View style={s.nav}>
    {tabs.map(([key,icon,title])=>{
      const current=key===page
      return <Tap key={key} style={{flex:1,gap:4,alignItems:'center'}} onPress={()=>go(key)}>
        <View style={[s.tab,current&&{backgroundColor:orange}]}><Icon name={icon} color={current?navy:'#CFD9E3'}/></View>
        <Text style={{fontSize:12,color:current?'white':'#CFD9E3',fontWeight:'600'}}>{title}</Text>
      </Tap>
    })}
  </View>:null
  const refresh=<RefreshControl refreshing={busy} onRefresh={()=>run(()=>load())}/>
  return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,backgroundColor:token?paper:navy}}>
    <StatusBar barStyle={token?'dark-content':'light-content'}/>
    <View style={{height:Platform.OS==='ios'?60:(StatusBar.currentHeight||28)+4}}/>
    {!!token&&page!=='home'&&<View style={[s.row,{paddingHorizontal:16,paddingVertical:8}]}>
      <Tap label="Quay lại" onPress={back} style={s.touch}><Icon name="ArrowLeft"/></Tap>
      <Text style={[s.title,{flex:1,fontSize:21}]}>{form?(form._id?'Sửa':'Tạo')+' '+create[page].toLowerCase():selected?'Chi tiết':active?.[0]||'Tài khoản'}</Text>
      {isList&&editable&&<Tap label={'Tạo '+create[page]} style={s.mark} onPress={()=>{if(!busy){X('');F({name:'',note:'',project:filter||projects[0]?._id,quantity:'',unit:''})}}}><Icon name="Plus"/></Tap>}
    </View>}
    {!!error&&<View style={[s.row,{backgroundColor:'#FCE7E3',padding:14}]}>
      <Text accessibilityRole="alert" style={{color:'#942B20',flex:1,fontSize:16}}>{error}</Text>
      <Tap label="Đóng" style={s.touch} onPress={()=>X('')}><Icon name="X"/></Tap>
    </View>}
    {busy&&!isList&&<ActivityIndicator color={orange} style={{margin:5}}/>}
    {!token?<ScrollView keyboardShouldPersistTaps="handled" style={{backgroundColor:paper}}>
      <Banner login/>
      <View style={[s.card,{margin:18,marginTop:-28,padding:22,gap:19}]}>
        <Text style={s.title}>Đăng nhập</Text>
        <Field label="Email" icon="Mail" email value={email} onChangeText={E} placeholder="Email tài khoản"/>
        <Field label="Mật khẩu" icon="LockKeyhole" secret value={password} onChangeText={W} placeholder="Nhập mật khẩu"/>
        <Button title={busy?'Đang kết nối…':'Đăng nhập'} icon="ArrowRight" disabled={busy} onPress={login}/>
      </View>
    </ScrollView>:isList?<FlatList key={page} contentContainerStyle={s.body} refreshControl={refresh}
      keyboardShouldPersistTaps="handled" data={list} keyExtractor={r=>r._id} renderItem={item}
      initialNumToRender={6} windowSize={5}
      ListHeaderComponent={<View style={{gap:12}}>
        <Field icon="Search" placeholder="Tìm tên, mã hoặc ghi chú" value={query} onChangeText={Q}/>
        {page!=='projects'&&<ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {[{_id:'',name:'Tất cả'},...projects].map(p=><Tap key={p._id} style={[s.chip,filter===p._id&&{backgroundColor:navy}]} onPress={()=>H(p._id)}>
            <Text style={[s.small,{fontWeight:'700',color:filter===p._id?'white':ink}]}>{p.name}</Text>
          </Tap>)}
        </ScrollView>}
        <Text style={s.small}>{list.length} kết quả{rows.length===200?' · Trong 200 mục gần nhất':''}</Text>
      </View>}
      ListEmptyComponent={!busy?<View style={s.card}><Text style={s.text}>{error?'Không tải được danh sách.':'Chưa có dữ liệu phù hợp.'}</Text>
        <Button light icon="RefreshCw" title="Tải lại" onPress={()=>go(page)}/></View>:null}
    />:<ScrollView key={page+(form?'form':selected?'detail':'root')} contentContainerStyle={s.body}
      keyboardShouldPersistTaps="handled" refreshControl={form||selected?undefined:refresh}>
      {form?editor:selected?detail(selected):page==='home'?home:<View style={s.card}>
        <Text style={s.title}>{user?.name||'Tài khoản'}</Text>
        <Text style={s.text}>{user?.email||email}</Text><Text style={s.text}>{role}</Text>
        <Text style={s.small}>SiteProgress · Đoàn Mai Nhật Anh</Text>
        <Button title="Đăng xuất" danger onPress={logout} icon="LogOut"/>
      </View>}
    </ScrollView>}
    {nav}
  </KeyboardAvoidingView>
}
const s=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',gap:10},
  title:{fontSize:24,fontWeight:'800',color:ink,letterSpacing:-.5},
  whiteTitle:{fontSize:26,fontWeight:'800',color:'white',lineHeight:33},
  text:{fontSize:17,color:ink,lineHeight:24},
  bold:{fontSize:16,fontWeight:'700',color:ink,lineHeight:22},
  small:{fontSize:14,color:dim,lineHeight:20},
  kicker:{fontSize:12,fontWeight:'800',letterSpacing:1.3},
  card:{padding:17,borderRadius:21,backgroundColor:'white',gap:15,borderWidth:1,borderColor:'#E3EAF1'},
  btn:{minHeight:52,borderRadius:14,justifyContent:'center',paddingHorizontal:12,paddingVertical:11},
  input:{borderWidth:1.3,borderRadius:14,borderColor:'#CFD9E3',minHeight:52,paddingHorizontal:12,backgroundColor:'white'},
  entry:{flex:1,fontSize:16,color:ink,minHeight:50,paddingVertical:11},
  line:{paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#DCE5EE'},
  badge:{height:40,width:40,borderRadius:13,alignItems:'center',justifyContent:'center'},
  mark:{height:44,width:44,borderRadius:14,backgroundColor:orange,alignItems:'center',justifyContent:'center'},
  avatar:{height:48,width:48,borderRadius:24,backgroundColor:navy,alignItems:'center',justifyContent:'center'},
  touch:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  body:{padding:17,paddingBottom:65,gap:14},
  photo:{width:'100%',height:210,borderRadius:15,backgroundColor:paper},
  nav:{backgroundColor:navy,flexDirection:'row',paddingTop:10,paddingBottom:Platform.OS==='ios'?32:46},
  tab:{paddingVertical:5,paddingHorizontal:15,borderRadius:20},
  chip:{borderRadius:25,paddingHorizontal:16,paddingVertical:11,backgroundColor:'white',marginRight:8}
})
