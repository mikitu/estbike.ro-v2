import { ExternalAccountActions, PersonalArea } from "../../components/account/personal-area";

export default function AccountPage(){
  return <PersonalArea title="Contul meu EST BIKE">
    <p>Alege secțiunea pe care vrei să o deschizi. Poți folosi favoritele, kiturile salvate și comenzile demonstrative din acest browser.</p>
    <section className="personal-panel">
      <h2>Contul din magazin</h2>
      <p>Pentru datele personale și activitatea comercială din magazin, intră în contul tău pe estbike.ro.</p>
      <ExternalAccountActions />
    </section>
  </PersonalArea>;
}
