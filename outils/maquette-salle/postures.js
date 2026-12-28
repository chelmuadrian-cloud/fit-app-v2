/* posées sur le canapé, le téléphone en main */
{const tel=(P,K)=>{const g=K.grp(K.box(.078,.158,.010,K.MA.dark)),e=new T.Mesh(new T.PlaneGeometry(.068,.142),new T.MeshBasicMaterial({color:'#bfe8ff'}));e.position.z=-.0056;e.rotation.y=Math.PI;g.add(e);return[[g,w=>{const h=w.R.g,t=w.neck.clone().add(K.v(0,.16,.06));g.position.copy(h).add(K.v(0,.035,-.012));g.lookAt(t);g.rotateY(Math.PI)}]]};
const tient={abs:[.03,.98,.30],pole:[.55,-1,-.25],pal:[-.3,.2,-1],g:1,kn:[.1,1,.25],cu:.8,curl:.8};
const assise=(H,F,t,z)=>{const p={ha:.545,z,t,tp:t*.5,hd:44,H,F};return[p,{...p}]};
mv('canape','abd|qua|dor',assise([{abs:[.15,.60,.36],pole:[1,-.2,-.6],pal:[0,-1,0],curl:.35},tient],[{x:.14,y:0,z:.62,p:0,yaw:12},{x:.12,y:0,z:.74,p:-8,yaw:6}],-20,.03),{con:0,pr:tel});
mv('canape2','abd|qua|dor',assise([{abs:[.05,.93,.29],pole:[.6,-1,-.25],pal:[-.4,.6,-1],curl:.75},tient],[{x:.07,y:.37,z:.86,p:-62,yaw:6,base:.37},{x:.09,y:.37,z:.90,p:-66,yaw:8,base:.37}],-24,.02),{con:0,pr:tel});}
