import { Feedback } from "../../../components/management";

export default function Loading() {
  return <main className="panel-content" aria-busy="true"><Feedback title="Se încarcă datele…" /></main>;
}
