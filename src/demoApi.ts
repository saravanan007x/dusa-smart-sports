// In-browser stand-in for server/index.ts, used only by the static GitHub Pages build.
// Records live in this browser's localStorage, so each visitor has their own copy.
import {ownerInsights} from '../server/insights';

type Row=any;
type Db={users:Row[];customers:Row[];branches:Row[];courts:Row[];pricing:Row[];blocks:Row[];bookings:Row[];payments:Row[];transactions:Row[];plans:Row[];memberships:Row[];renewals:Row[];enquiries:Row[];tasks:Row[];notifications:Row[]};

const KEY='dusa-demo-db-v1';
const PASSWORD='Demo@123';
const DATE_KEYS=new Set(['startAt','endAt','createdAt','expiresAt','dueAt','oldExpiry','newExpiry']);
const DAY=86400000;

class HttpError extends Error{constructor(public status:number,message:string){super(message)}}
const add=(table:Row[],row:Row)=>{const saved={id:table.reduce((m,r)=>Math.max(m,r.id),0)+1,createdAt:new Date(),...row};table.push(saved);return saved};
const byId=(table:Row[],id:unknown)=>table.find(r=>r.id===Number(id));
const reference=()=>Array.from(crypto.getRandomValues(new Uint8Array(4)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
const date=(value:unknown)=>{const d=new Date(value as string);if(Number.isNaN(d.getTime()))throw new HttpError(400,'Enter a valid date');return d};

// Mirrors server/seed.ts.
function seed():Db{
  const db:Db={users:[],customers:[],branches:[],courts:[],pricing:[],blocks:[],bookings:[],payments:[],transactions:[],plans:[],memberships:[],renewals:[],enquiries:[],tasks:[],notifications:[]};
  const owner=add(db.users,{name:'Arun Kumar',email:'owner@dusa.demo',role:'Owner'});
  add(db.users,{name:'Meena S',email:'reception@dusa.demo',role:'Receptionist'});
  const customerUser=add(db.users,{name:'Priya Raman',email:'customer@dusa.demo',role:'Customer'});
  ['Priya Raman','Karthik S','Ananya Iyer','Vikram Raj','Nisha M','Suresh P','Divya K'].forEach((name,i)=>add(db.customers,{name,phone:`90000000${String(i+1).padStart(2,'0')}`,email:`member${i+1}@example.test`,userId:i===0?customerUser.id:null}));
  for(const [name,sport,count,price] of [['Tiruppalai','Badminton',4,450],['Kalavasal','Pickleball',2,550]] as const){
    const branch=add(db.branches,{name,opens:'06:00',closes:'22:00'});
    for(let i=1;i<=count;i++){const court=add(db.courts,{name:`${sport} Court ${i}`,sport,active:true,branchId:branch.id});add(db.pricing,{courtId:court.id,durationMin:60,price})}
  }
  for(const [name,price,durationDays] of [['Gold',2499,30],['Platinum',5999,90],['Couple',4499,30],['Badminton Coaching',3999,30],['Pickleball Coaching',4299,30]] as const)add(db.plans,{name,price,durationDays,active:true});
  for(let i=0;i<6;i++){
    const plan=db.plans[i%db.plans.length];const startAt=new Date();startAt.setDate(startAt.getDate()-(i*8+6));const expiresAt=new Date(startAt);expiresAt.setDate(expiresAt.getDate()+plan.durationDays);
    const m=add(db.memberships,{customerId:db.customers[i].id,planId:plan.id,startAt,expiresAt,paymentStatus:'Paid'});
    add(db.transactions,{category:'Membership',amount:plan.price,reference:`SEED-M-${i}`,membershipId:m.id,createdAt:startAt});
  }
  for(let i=0;i<28;i++){
    const startAt=new Date();startAt.setDate(startAt.getDate()-(i%14));startAt.setHours(7+(i%11),0,0,0);
    const court=db.courts[i%db.courts.length];const price=db.pricing.find(p=>p.courtId===court.id)!.price;
    const b=add(db.bookings,{reference:`SEED-B-${i}`,courtId:court.id,customerId:db.customers[i%db.customers.length].id,startAt,endAt:new Date(startAt.getTime()+3600000),status:'Completed',price});
    add(db.payments,{bookingId:b.id,amount:price,status:'Paid',method:'Mock',reference:`SEED-P-${i}`});
    add(db.transactions,{category:'Booking',amount:price,reference:`SEED-T-${i}`,bookingId:b.id,createdAt:startAt});
  }
  ['Rohit N','Lakshmi P','Farhan A','Sneha V'].forEach((name,i)=>add(db.enquiries,{name,phone:`98888000${i}0`,sport:i%2?'Pickleball':'Badminton',status:['New','Contacted','Trial Scheduled','Converted'][i]}));
  add(db.tasks,{title:'Call Rohit about trial session',dueAt:new Date(Date.now()+DAY),done:false,userId:owner.id});
  return db;
}

const save=(db:Db)=>localStorage.setItem(KEY,JSON.stringify(db));
function load():Db{
  const stored=localStorage.getItem(KEY);
  if(stored)return JSON.parse(stored,(k,v)=>DATE_KEYS.has(k)&&typeof v==='string'?new Date(v):v);
  const db=seed();save(db);return db;
}

// Joined views, shaped like the Prisma "include" results the screens expect.
const courtView=(db:Db,c:Row)=>({...c,branch:byId(db.branches,c.branchId),pricing:db.pricing.filter(p=>p.courtId===c.id),blocks:db.blocks.filter(b=>b.courtId===c.id)});
const bookingView=(db:Db,b:Row)=>({...b,court:courtView(db,byId(db.courts,b.courtId)!),customer:byId(db.customers,b.customerId),payment:db.payments.find(p=>p.bookingId===b.id)||null});
const membershipView=(db:Db,m:Row)=>({...m,customer:byId(db.customers,m.customerId),plan:byId(db.plans,m.planId),renewals:db.renewals.filter(r=>r.membershipId===m.id)});

// The few Prisma queries server/insights.ts makes, so the dashboard shares its maths with the server.
function insightsDb(db:Db){
  const within=(d:Date,r:{gte:Date;lte:Date})=>d>=r.gte&&d<=r.lte;
  const matches=(c:Row,w:Row)=>(!w.branchId||c.branchId===w.branchId)&&(!w.sport||c.sport===w.sport)&&(w.active===undefined||c.active===w.active);
  const newest=(a:Row,b:Row)=>b.createdAt.getTime()-a.createdAt.getTime();
  return {
    court:{findMany:async({where}:Row)=>db.courts.filter(c=>matches(c,where)).map(c=>courtView(db,c))},
    booking:{findMany:async({where}:Row)=>db.bookings.filter(b=>within(b.startAt,where.startAt)&&matches(byId(db.courts,b.courtId)!,where.court)).map(b=>bookingView(db,b)).sort(newest)},
    transaction:{findMany:async({where}:Row)=>db.transactions.filter(t=>within(t.createdAt,where.createdAt)).sort(newest)},
    membership:{findMany:async()=>db.memberships.map(m=>membershipView(db,m))},
    renewal:{findMany:async({where}:Row)=>db.renewals.filter(r=>within(r.createdAt,where.createdAt)).map(r=>({...r,membership:membershipView(db,byId(db.memberships,r.membershipId)!)}))},
    branch:{findMany:async()=>db.branches.map(b=>({...b,courts:db.courts.filter(c=>c.branchId===b.id)}))}
  };
}

function dashboard(db:Db,q:Record<string,string>){
  const from=q.from?date(q.from):new Date(Date.now()-30*DAY),to=q.to?date(q.to):new Date();
  const courts=db.courts.filter(c=>(!q.branchId||c.branchId===Number(q.branchId))&&(!q.sport||c.sport===q.sport));
  const bookings=db.bookings.filter(b=>b.startAt>=from&&b.startAt<=to&&courts.some(c=>c.id===b.courtId)).map(b=>bookingView(db,b));
  const ids=new Set(bookings.map(b=>b.id));
  const transactions=db.transactions.filter(t=>t.createdAt>=from&&t.createdAt<=to&&(!q.category||t.category===q.category)&&(t.category==='Membership'||ids.has(t.bookingId))).sort((a,b)=>a.createdAt.getTime()-b.createdAt.getTime());
  const total=(rows:Row[])=>rows.reduce((s,t)=>s+t.amount,0);
  const branchRevenue:Record<string,number>={};for(const b of bookings){const paid=transactions.find(t=>t.bookingId===b.id);if(paid){const name=b.court.branch!.name;branchRevenue[name]=(branchRevenue[name]||0)+paid.amount}}
  const trend:Record<string,number>={};for(const t of transactions){const k=t.createdAt.toISOString().slice(0,10);trend[k]=(trend[k]||0)+t.amount}
  const now=new Date(),soon=new Date(Date.now()+30*DAY),memberships=db.memberships,enquiries=db.enquiries;
  return {
    revenue:total(transactions),bookingRevenue:total(transactions.filter(t=>t.category==='Booking')),membershipRevenue:total(transactions.filter(t=>t.category==='Membership')),
    activeMembers:memberships.filter(m=>m.expiresAt>now).length,expiring:memberships.filter(m=>m.expiresAt>now&&m.expiresAt<soon).length,
    renewalRate:memberships.length?Math.round(memberships.filter(m=>db.renewals.some(r=>r.membershipId===m.id)).length/memberships.length*100):0,
    conversionRate:enquiries.length?Math.round(enquiries.filter(e=>e.status==='Converted').length/enquiries.length*100):0,
    bookings:bookings.length,
    utilization:courts.length?Math.round(bookings.filter(b=>b.status!=='Cancelled').length/(courts.length*Math.max(1,Math.ceil((to.getTime()-from.getTime())/DAY))*16)*100):0,
    trend:Object.entries(trend).map(([day,value])=>({day,value})),branches:Object.entries(branchRevenue).map(([name,value])=>({name,value})),
    transactions:transactions.slice(-12).reverse(),
    funnel:['New','Contacted','Trial Scheduled','Converted','Lost'].map(status=>({status,count:enquiries.filter(e=>e.status===status).length})),
    heatmap:Array.from({length:16},(_,i)=>({hour:i+6,count:bookings.filter(b=>b.startAt.getHours()===i+6).length})),
    expirations:memberships.map(m=>({date:m.expiresAt.toISOString().slice(0,10)}))
  };
}

async function handle(path:string,method:string,body:Row,token:string):Promise<unknown>{
  const url=new URL(path,'http://demo.local');const route=`${method} ${url.pathname.replace(/\/\d+(?=\/|$)/,'/:id')}`;
  const id=Number(url.pathname.match(/\/(\d+)(?=\/|$)/)?.[1]);const q=Object.fromEntries(url.searchParams);
  const db=load();

  if(route==='POST /api/login'){
    const u=db.users.find(x=>x.email===body.email);if(!u||body.password!==PASSWORD)throw new HttpError(401,'Invalid demo credentials');
    return {token:`demo-${u.id}`,user:{name:u.name,role:u.role,customerId:db.customers.find(c=>c.userId===u.id)?.id}};
  }

  const user=byId(db.users,token.replace('demo-',''));if(!user)throw new HttpError(401,'Please sign in');
  const customerId=db.customers.find(c=>c.userId===user.id)?.id;
  const only=(...roles:string[])=>{if(!roles.includes(user.role))throw new HttpError(403,'Access denied')};

  switch(route){
    case 'GET /api/bootstrap':return {branches:db.branches.map(b=>({...b,courts:db.courts.filter(c=>c.branchId===b.id).map(c=>courtView(db,c))})),plans:db.plans.filter(p=>p.active)};
    case 'GET /api/bookings':return db.bookings.filter(b=>user.role!=='Customer'||b.customerId===customerId).sort((a,b)=>b.startAt.getTime()-a.startAt.getTime()).slice(0,300).map(b=>bookingView(db,b));
    case 'POST /api/bookings':{
      const durationMin=Number(body.durationMin??60),pay=body.pay??true;const start=date(body.startAt),end=new Date(start.getTime()+durationMin*60000);
      if(start<new Date())throw new HttpError(400,'Choose a future time');
      if(!Number.isInteger(durationMin)||durationMin<30||durationMin>180)throw new HttpError(400,'Invalid duration');
      const court=byId(db.courts,body.courtId);if(!court||!court.active)throw new HttpError(400,'Court unavailable');
      const branch=byId(db.branches,court.branchId)!;
      const localHour=(d:Date)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);
      if(localHour(start)<branch.opens||localHour(end)>branch.closes||start.toDateString()!==end.toDateString())throw new HttpError(400,'Outside opening hours');
      const price=db.pricing.find(p=>p.courtId===court.id&&p.durationMin===durationMin)?.price;if(!price)throw new HttpError(400,'Duration not configured');
      let cid=user.role==='Customer'?customerId:Number(body.customerId);
      if(!cid&&(!body.name||!body.phone))throw new HttpError(400,'Enter customer name and phone');
      const overlaps=(r:Row)=>r.courtId===court.id&&r.startAt<end&&r.endAt>start;
      if(db.bookings.some(b=>b.status!=='Cancelled'&&overlaps(b))||db.blocks.some(overlaps))throw new HttpError(409,'This slot is no longer available');
      if(!cid)cid=add(db.customers,{name:body.name,phone:body.phone,email:null,userId:null}).id;
      const ref=`DUSA-${reference()}`;
      const b=add(db.bookings,{reference:ref,courtId:court.id,customerId:cid,startAt:start,endAt:end,status:pay?'Confirmed':'Pending',price});
      if(pay){add(db.payments,{bookingId:b.id,amount:price,status:'Paid',method:'Mock',reference:`PAY-${ref}`});add(db.transactions,{category:'Booking',amount:price,reference:`TX-${ref}`,bookingId:b.id})}
      save(db);return b;
    }
    case 'PATCH /api/bookings/:id':{
      const b=byId(db.bookings,id);if(!b)throw new HttpError(404,'Booking not found');
      if(user.role==='Customer'&&b.customerId!==customerId)throw new HttpError(403,'Access denied');
      if(!['Confirmed','Checked In','Completed','Cancelled'].includes(body.status))throw new HttpError(400,'Invalid status');
      if(user.role==='Customer'&&body.status!=='Cancelled')throw new HttpError(403,'Access denied');
      if(body.status==='Cancelled'&&b.startAt<new Date())throw new HttpError(400,'Past bookings cannot be cancelled');
      b.status=body.status;save(db);return b;
    }
    case 'GET /api/crm':only('Owner','Receptionist');return {
      customers:[...db.customers].sort((a,b)=>a.name.localeCompare(b.name)),
      enquiries:[...db.enquiries].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()),
      memberships:db.memberships.map(m=>membershipView(db,m)).sort((a,b)=>a.expiresAt.getTime()-b.expiresAt.getTime()),
      tasks:db.tasks.map(t=>({...t,user:byId(db.users,t.userId)})),
      notifications:[...db.notifications].reverse().slice(0,100).map(n=>({...n,customer:byId(db.customers,n.customerId)}))
    };
    case 'POST /api/enquiries':{
      only('Owner','Receptionist');if(!body.name||!body.phone)throw new HttpError(400,'Name and phone required');
      const e=add(db.enquiries,{name:body.name,phone:body.phone,sport:body.sport||'Badminton',status:'New'});save(db);return e;
    }
    case 'PATCH /api/enquiries/:id':{
      only('Owner','Receptionist');if(!['New','Contacted','Trial Scheduled','Converted','Lost'].includes(body.status))throw new HttpError(400,'Invalid status');
      const e=byId(db.enquiries,id);if(!e)throw new HttpError(404,'Enquiry not found');e.status=body.status;save(db);return e;
    }
    case 'POST /api/memberships':{
      only('Owner','Receptionist');const plan=byId(db.plans,body.planId);if(!plan)throw new HttpError(400,'Choose a plan');
      if(!body.name||!body.phone)throw new HttpError(400,'Name and phone required');
      const c=add(db.customers,{name:body.name,phone:body.phone,email:body.email||null,userId:null});
      const startAt=new Date();const m=add(db.memberships,{customerId:c.id,planId:plan.id,startAt,expiresAt:new Date(startAt.getTime()+plan.durationDays*DAY),paymentStatus:'Paid'});
      add(db.transactions,{category:'Membership',amount:plan.price,reference:`MEM-${reference()}`,membershipId:m.id});save(db);return m;
    }
    case 'POST /api/memberships/:id/renew':{
      only('Owner','Receptionist');const m=byId(db.memberships,id);if(!m)throw new HttpError(404,'Membership not found');
      const plan=byId(db.plans,m.planId)!;const base=m.expiresAt>new Date()?m.expiresAt:new Date();const next=new Date(base.getTime()+plan.durationDays*DAY);
      add(db.renewals,{membershipId:m.id,oldExpiry:m.expiresAt,newExpiry:next,amount:plan.price});
      add(db.transactions,{category:'Membership',amount:plan.price,reference:`REN-${reference()}`,membershipId:m.id});
      m.expiresAt=next;m.paymentStatus='Paid';save(db);return {expiresAt:next};
    }
    case 'POST /api/reminders':{
      only('Owner','Receptionist');let count=0;
      for(const m of db.memberships){
        const days=Math.ceil((m.expiresAt.getTime()-Date.now())/DAY);if(![30,15,7,0].includes(days))continue;
        for(const channel of ['WhatsApp','Email']){const rule=`${m.id}-${days}-${channel}`;if(db.notifications.some(n=>n.rule===rule))continue;add(db.notifications,{customerId:m.customerId,channel,rule,message:`Your DUSA membership expires in ${days} days.`});count++}
      }
      save(db);return {count};
    }
    case 'GET /api/owner-insights':only('Owner');return ownerInsights(insightsDb(db) as any,q);
    case 'GET /api/dashboard':only('Owner');return dashboard(db,q);
    case 'POST /api/reset':only('Owner');save(seed());return {ok:true};
    default:throw new HttpError(404,'Not available in the online demo');
  }
}

export async function demoFetch(path:string,options:RequestInit={}):Promise<Response>{
  const headers=(options.headers||{}) as Record<string,string>;
  try{
    const result=await handle(path,options.method||'GET',options.body?JSON.parse(String(options.body)):{},(headers.Authorization||'').replace('Bearer ',''));
    return Response.json(result);
  }catch(e){
    const status=e instanceof HttpError?e.status:500;if(status===500)console.error(e);
    return Response.json({error:e instanceof HttpError?e.message:'Demo error'},{status});
  }
}
