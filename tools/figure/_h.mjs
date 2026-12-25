import { face, skin } from './face.mjs'
const f = process.argv[2]==='face'?face:skin
const h=(x,y)=>{for(let z=.115;z>0;z-=.0003)if(f(x,y,z)<0)return z*1000;return 0}
const X=[0,.006,.012,.018,.022,.026,.030,.034,.038,.042,.046,.050,.054,.058]
console.log('   y   '+X.map(x=>(x*1000).toFixed(0).padStart(5)).join(' ')+'   dips at x')
for(let y=-.012;y>-.121;y-=.006){const r=X.map(x=>h(x,y));const dip=[];for(let i=1;i<r.length-1;i++){const t=(X[i]-X[i-1])/(X[i+1]-X[i-1]),c=r[i-1]+(r[i+1]-r[i-1])*t;if(r[i]&&r[i+1]&&c-r[i]>.35)dip.push((X[i]*1000).toFixed(0)+':'+(c-r[i]).toFixed(1))}
console.log((y*1000).toFixed(0).padStart(6)+' '+r.map(v=>v.toFixed(1).padStart(5)).join(' ')+'   '+dip.join(' '))}
const wide=(y,z0)=>{let m=0;for(let z=z0;z<.1;z+=.002)for(let x=.1;x>0;x-=.0005)if(face(x,y,z)<0){m=Math.max(m,x);break}return m}
console.log([[-.015,.069],[-.040,.066],[-.055,.0612],[-.070,.055],[-.090,.0448],[-.105,.0300],[-.115,.018]].map(([y,w])=>y+' photo '+w+' model '+wide(y,y<-.08?.036:.012).toFixed(4)).join('\n'))
