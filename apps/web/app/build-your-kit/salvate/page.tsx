import type { Metadata } from "next";
import { SavedKits } from "../../../components/kit/saved";
export const metadata: Metadata={title:"Kit-urile mele",robots:{index:false,follow:false}};
export default function SavedKitsPage(){return <SavedKits />;}
