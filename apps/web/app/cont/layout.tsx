import type { Metadata } from "next";
import "./personal-area.css";

export const metadata:Metadata={
  title:{default:"Contul meu EST BIKE",template:"%s | Contul meu EST BIKE"},
  robots:{index:false,follow:false},
};

export default function AccountLayout({children}:{children:React.ReactNode}){
  return children;
}
