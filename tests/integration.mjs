import assert from 'node:assert/strict';
const base='http://localhost:4000/api';
async function request(path,token,method='GET',body){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()}}
const login=await request('/login',null,'POST',{email:'owner@dusa.demo',password:'Demo@123'});assert.equal(login.status,200);const token=login.data.token;
const before=(await request('/dashboard?from=2020-01-01',token)).data;
const bootstrap=(await request('/bootstrap',token)).data;
const court=bootstrap.branches[0].courts[0];
const start=new Date();start.setDate(start.getDate()+40);start.setHours(12,0,0,0);
const payload={courtId:court.id,name:'Integration Demo',phone:'9000012345',startAt:start.toISOString(),durationMin:60,pay:true};
const created=await request('/bookings',token,'POST',payload);assert.equal(created.status,201,JSON.stringify(created.data));
const conflict=await request('/bookings',token,'POST',payload);assert.equal(conflict.status,409);
const afterBooking=(await request('/dashboard?from=2020-01-01&to=2100-01-01',token)).data;
assert.ok(afterBooking.bookingRevenue>=before.bookingRevenue+court.pricing[0].price);
const membership=await request('/memberships',token,'POST',{name:'Integration Member',phone:'9000012346',planId:bootstrap.plans[0].id});assert.equal(membership.status,200);
const renewal=await request(`/memberships/${membership.data.id}/renew`,token,'POST',{});assert.equal(renewal.status,200);
const crm=(await request('/crm',token)).data;const record=crm.memberships.find(m=>m.id===membership.data.id);assert.equal(record.renewals.length,1);assert.ok(new Date(record.expiresAt)>new Date(renewal.data.expiresAt)-1000);
const final=(await request('/dashboard?from=2020-01-01&to=2100-01-01',token)).data;assert.ok(final.membershipRevenue>=before.membershipRevenue+bootstrap.plans[0].price*2);
console.log('Booking conflict, membership renewal, and revenue checks passed');
