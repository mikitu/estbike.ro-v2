import { UserRound } from "lucide-react";
import { accountLogin, accountPath, accountRegistration, type AccountLinkKey } from "../../lib/account-navigation";
import { AccountNavigationLinks } from "./account-links";

const groups=[
  {label:"Contul meu",links:["dashboard","settings"]},
  {label:"My Garage",links:["garage","vehicles","appointments","history"]},
  {label:"Shopping",links:["orders","favorites","kits","offers"]},
  {label:"Adventure Club",links:["club","membership","rewards","events","routes"]},
] as const satisfies readonly {label:string;links:readonly AccountLinkKey[]}[];

export function PersonalArea({pathname=accountPath,title,children}:{pathname?:string;title:string;children:React.ReactNode}){
  return <main className="shell personal-area" id="continut">
    <aside className="personal-sidebar">
      <div className="personal-identity"><UserRound aria-hidden="true" /><strong>Contul meu EST BIKE</strong></div>
      <nav aria-label="Navigație cont">
        {groups.map(({label,links})=><section key={label} aria-label={label}>
          <AccountNavigationLinks items={links} pathname={pathname} />
        </section>)}
      </nav>
    </aside>
    <div className="personal-content"><h1>{title}</h1>{children}</div>
  </main>;
}

export function ExternalAccountActions(){
  return <div className="personal-actions">
    <a href={accountLogin}>Intră în cont</a>
    <a href={accountRegistration}>Creează un cont</a>
  </div>;
}
