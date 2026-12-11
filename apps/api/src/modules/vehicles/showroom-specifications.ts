import { BadRequestException } from '@nestjs/common';

export type VehicleUniverse = "moto"|"velo"|"atv-ssv"|"snow"|"marine";
type Specification = {key:string;label:string;type:"number"|"text";unit?:string};

const mass:Specification={key:"greutate",label:"Greutate",type:"number",unit:"kg"};
const engine:Specification={key:"tipMotor",label:"Tip motor",type:"text"};
const displacement:Specification={key:"cilindree",label:"Cilindree",type:"number",unit:"cm³"};
const power:Specification={key:"putere",label:"Putere",type:"number",unit:"CP"};
const transmission:Specification={key:"transmisie",label:"Transmisie",type:"text"};

export const vehicleSpecifications:Record<VehicleUniverse,readonly Specification[]>={
  moto:[engine,displacement,power,transmission,mass,
    {key:"cuplu",label:"Cuplu",type:"number",unit:"Nm"},{key:"inaltimeSa",label:"Înălțimea șeii",type:"number",unit:"mm"},
    {key:"rezervor",label:"Capacitate rezervor",type:"number",unit:"l"}],
  velo:[{key:"cadru",label:"Cadru",type:"text"},{key:"roti",label:"Diametrul roților",type:"number",unit:"″"},
    {key:"frane",label:"Frâne",type:"text"},transmission,mass],
  "atv-ssv":[engine,displacement,power,transmission,mass,
    {key:"tractiune",label:"Tracțiune",type:"text"},{key:"sarcinaUtila",label:"Sarcină utilă",type:"number",unit:"kg"}],
  snow:[engine,displacement,power,mass,{key:"senila",label:"Lungime șenilă",type:"number",unit:"mm"},
    {key:"suspensie",label:"Suspensie",type:"text"}],
  marine:[{key:"propulsie",label:"Propulsie",type:"text"},power,mass,
    {key:"lungime",label:"Lungime totală",type:"number",unit:"m"},{key:"latime",label:"Lățime",type:"number",unit:"m"},
    {key:"rezervor",label:"Capacitate rezervor",type:"number",unit:"l"}],
};

export function applyTypedSpecifications(universe:VehicleUniverse,values:Record<string,unknown>,
    typed:Record<string,string|number|null>|undefined) {
  if (!typed) return values;
  for (const [key,value] of Object.entries(typed)) {
    const field=vehicleSpecifications[universe].find(item=>item.key===key);
    if (!field || (value!==null&&typeof value!==(field.type==='number'?'number':'string')))
      throw new BadRequestException('Invalid specification for '+universe+': '+key);
    if (value===null) delete values[key];
    else values[key]=value;
  }
  if (Object.keys(values).length>50) throw new BadRequestException('Maximum 50 attributes');
  return values;
}
