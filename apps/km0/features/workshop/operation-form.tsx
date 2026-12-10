import type {ReactNode} from "react";
import { MutationForm } from "../../components/mutation-form";
import { operationCommand } from "./operations-actions";

export function OperationForm({action,id,tab="",revision,title,confirmation,children}:{
  action:Parameters<typeof operationCommand>[0];id?:string;tab?:string;revision?:number;title:string;confirmation?:string;children?:ReactNode;
}) {
  return <MutationForm title={title} confirmation={confirmation} action={operationCommand.bind(null,action,id,tab)}>
    {revision&&<input type="hidden" name="revision" value={revision}/>}
    {children}
  </MutationForm>;
}
