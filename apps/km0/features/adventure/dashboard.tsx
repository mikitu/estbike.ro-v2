import Link from "next/link";
import {
  ArrowRight,
  Bike,
  CalendarDays,
  CarFront,
  Clock,
  Compass,
  Database,
  Layers,
  Mail,
  MapPin,
  Motorbike,
  Mountain,
  Sailboat,
  Settings,
  ShieldCheck,
  Snowflake,
  Tent,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  DashboardHeader,
  MetricGroup,
  OperationalPanel,
  OperationalRow,
  type Metric,
} from "../../components/dashboard";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { ApiFailure } from "../../components/management";
import { ActionLink } from "../../components/actions";
import type { requireSession } from "../../lib/session";
import { pathForRecord, statusLabels, universeLabels } from "./config";
import { adventureAsset } from "./forms";
import type { ReactNode } from "react";

const activities = { moto: Motorbike, velo: Bike, "atv-ssv": CarFront, snow: Snowflake, marine: Sailboat };
const types = { destination: MapPin, route: Mountain, experience: Tent };
const date = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Bucharest",
});
const time = new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" });
function stamp(value: string) {
  const instant = new Date(value);
  return (
    <time dateTime={value}>
      {date.format(instant)}, {time.format(instant)}
    </time>
  );
}
function age(value: string) {
  const minutes = Math.floor((Date.now() - Date.parse(value)) / 60000);
  return minutes >= 0 && minutes < 60 ? (
    <time dateTime={value} title={new Date(value).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest" })}>
      {minutes === 0 ? "acum" : `acum ${minutes} min`}
    </time>
  ) : (
    stamp(value)
  );
}

export async function AdventureDashboard({
  api,
  path,
  selected,
  filter,
}: Pick<Awaited<ReturnType<typeof requireSession>>, "api"> & {
  path: string;
  selected?: keyof typeof universeLabels;
  filter: ReactNode;
}) {
  const href = (target: string) =>
    "/operatiuni/adventure-" + target + (selected ? (target.includes("?") ? "&" : "?") + "universe=" + selected : "");
  let data;
  try {
    data = await api.get("/v1/staff/adventure/dashboard", { query: { universe: selected } });
  } catch (error) {
    return <ApiFailure error={error} retry={href("hub")} />;
  }
  const metrics: Metric[] = [
    {
      label: "Destinații publicate",
      value: data.destinations,
      href: href("destinatii?publication=published"),
      icon: MapPin,
      tone: "orange",
    },
    {
      label: "Trasee publicate",
      value: data.routes,
      href: href("trasee?publication=published"),
      icon: Mountain,
      tone: "green",
    },
    {
      label: "Experiențe publicate",
      value: data.experiences,
      href: href("experiente?publication=published"),
      icon: Tent,
      tone: "blue",
    },
    {
      label: "Sesiuni viitoare",
      value: data.sessions,
      href: href("calendar?upcoming=true"),
      icon: CalendarDays,
      tone: "purple",
    },
    {
      label: "Solicitări în lucru",
      value: data.enquiries,
      href: href("solicitari?pending=true"),
      icon: Users,
      tone: "orange",
    },
    {
      label: "Trasee de verificat",
      value: data.routesToVerify,
      href: href("verificare?queue=verification"),
      icon: ShieldCheck,
      tone: "green",
    },
    {
      label: "Dovezi care expiră",
      value: data.expiring,
      href: href("verificare?queue=expiry"),
      icon: Clock,
      tone: data.expiry.some((i) => i.expired) ? "red" : "amber",
    },
    {
      label: "Experiențe cu date lipsă",
      value: data.experiencesIncomplete,
      href: href("verificare?queue=incomplete"),
      icon: Database,
      tone: "slate",
    },
  ];
  return (
    <div className="km0-dashboard">
      <DashboardHeader
        title="Adventure Hub"
        description="Experiențe · Trasee · Destinații · Comunitate"
        icon={<Compass />}
        image="/adventure-panorama.webp"
        actions={
          <ActionLink href={path + "?tab=descoperire&universe=" + (selected ?? "velo")}>
            <Settings size={17} />
            Configurare descoperire
          </ActionLink>
        }
      />
      <MetricGroup filter={filter} metrics={metrics} />
      <div className="dash-panels">
        <OperationalPanel
          title="Necesită atenție"
          icon={TriangleAlert}
          empty="Nu sunt probleme de publicare."
          action={
            <Link
              className="dash-count"
              href={href("verificare?queue=attention")}
              aria-label={`Vezi toate cele ${data.attentionCount} fișe`}
            >
              {data.attentionCount}
            </Link>
          }
        >
          {data.attention.map((item) => (
            <OperationalRow
              key={item.id}
              title={item.title}
              detail={item.issues[0]}
              href={pathForRecord(item.kind, item.id) + "?tab=publicare"}
            />
          ))}
        </OperationalPanel>
        <OperationalPanel
          title="Următoarele experiențe"
          icon={CalendarDays}
          empty="Nu sunt sesiuni viitoare în selecția curentă."
          action={
            <Link className="dash-calendar" href={href("calendar")}>
              Vezi calendar <ArrowRight size={16} />
            </Link>
          }
        >
          {data.upcoming.map((item) => {
            const universe = selected ?? item.universes[0];
            const Icon = activities[universe] ?? Tent;
            return (
              <OperationalRow
                key={item.id}
                title={item.title}
                href={href("calendar/" + item.id)}
                leading={
                  <DashboardThumbnail src={item.hero ? adventureAsset(item.hero.reference, item.hero.id) : undefined} />
                }
                detail={
                  <>
                    <CalendarDays size={14} />
                    {stamp(item.startsAt)}
                  </>
                }
                trailing={
                  <span className="dash-status" data-status={item.status} title={statusLabels[item.status]}>
                    <Icon size={16} aria-label={universeLabels[universe]} />
                    <span>{statusLabels[item.status]}</span>
                  </span>
                }
              />
            );
          })}
        </OperationalPanel>
        <OperationalPanel
          title="Solicitări recente"
          icon={Mail}
          empty={
            data.recent === null ? "Acces restricționat la solicitări." : "Nu există solicitări în selecția curentă."
          }
        >
          {data.recent?.map((item) => (
            <OperationalRow
              key={item.id}
              title={item.name}
              href={href("solicitari/" + item.id)}
              detail={item.title ?? statusLabels[item.kind as keyof typeof statusLabels]}
              trailing={
                <small className="dash-request">
                  {age(item.createdAt)}
                  <span>{statusLabels[item.status]}</span>
                </small>
              }
            />
          ))}
        </OperationalPanel>
        <OperationalPanel title="Conținut în pregătire" icon={Layers} empty="Nu există ciorne sau fișe în evaluare.">
          {data.preparation.map((item) => {
            const Icon = types[item.kind];
            return (
              <OperationalRow
                key={item.id}
                title={item.title}
                href={pathForRecord(item.kind, item.id)}
                leading={
                  item.hero ? (
                    <DashboardThumbnail src={adventureAsset(item.hero.reference, item.hero.id)} />
                  ) : (
                    <Icon
                      size={18}
                      aria-label={{ route: "Traseu", experience: "Experiență", destination: "Destinație" }[item.kind]}
                    />
                  )
                }
                detail={item.issues[0] ?? statusLabels[item.publication]}
              />
            );
          })}
        </OperationalPanel>
        <OperationalPanel
          title="Verificări care expiră"
          icon={Clock}
          tone={data.expiry.some((i) => i.expired) ? "red" : "amber"}
          empty="Nicio dovadă expirată sau cu termen în următoarele 30 de zile."
        >
          {data.expiry.map((item) => (
            <OperationalRow
              key={item.id}
              title={item.title}
              href={pathForRecord("route", item.id) + "?tab=acces"}
              detail={
                <span data-tone={item.expired ? "red" : "amber"}>
                  Dovada de acces {item.expired ? "a expirat" : "expiră"} la {date.format(new Date(item.expiresAt))}.
                  Actualizează dovada.
                </span>
              }
            />
          ))}
        </OperationalPanel>
      </div>
    </div>
  );
}
