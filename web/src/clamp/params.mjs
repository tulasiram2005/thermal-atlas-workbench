export const PARAMS=Object.freeze({bore:50,outer:60,slot:3,height:60,plate:20,wall:5,
  pitch:80,mount:14,corner:12,side:75,blend:3,lugRadius:12,lugX:88,lugY:42,
  lugWidth:36,tap:7,clearance:9,counter:15,counterDepth:8});
export const features=['Flange blank','Pocket and ribs','Collar and bore','Clamp lug','Mounting pattern','Bolt seats','Saw cut'];
export const materials={'Al 6061-T6':[167,2700,896,23.6e-6],'Carbon steel 1045':[49.8,7850,486,11.2e-6],
  'Stainless 304':[16.2,8000,500,17.2e-6],'Grey cast iron':[46,7200,460,10.5e-6],
  Copper:[401,8960,385,16.5e-6],'Titanium Ti-6Al-4V':[6.7,4430,526,8.6e-6]};
export const defaults={material:'Al 6061-T6',bore:50,slot:3,tight:false,hot:100,base:20,ambient:22,hAir:12,baseH:1800,contact:2500,fixedBase:false,fluxMode:false,flux:12000};
