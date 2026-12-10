export const areas={jobs:"/operatiuni/ordine",quotations:"/operatiuni/devize",parts:"/operatiuni/consumabile",
  history:"/operatiuni/istoric",team:"/operatiuni/echipa"} as const;
export const jobStates={open:"Deschis",diagnosis:"Diagnoză",awaiting_approval:"Așteaptă aprobarea",awaiting_parts:"Așteaptă piese",in_progress:"În lucru",
  quality:"Control calitate",handover:"Pregătit de predare",delivered:"Predat",completed:"Finalizat",cancelled:"Anulat"} as const;
export const quoteStates={draft:"Ciornă",issued:"În așteptare aprobare",accepted:"Acceptat",withdrawn:"Retras",rejected:"Respins"} as const;
export const lineTypes={labour:"Manoperă",part:"Piesă",consumable:"Consumabil",additional:"Cost suplimentar"} as const;
export const operationStates={pending:"În așteptare",in_progress:"În lucru",completed:"Finalizată",cancelled:"Anulată"} as const;
