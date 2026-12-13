import { IconAlertTriangle, IconCalendarEvent, IconCircleCheck, IconCircleX, IconClipboardCheck, IconCloudRain, IconCoins, IconKey, IconLoader2, IconSun, IconTelescope, IconTemperature, type Icon } from "@tabler/icons-react";
import type { Grade, Quality, SourceId } from "./lib/quality";

const SOURCE_ICONS: Record<SourceId, Icon> = {
  irradiance: IconSun, temperature: IconTemperature, weather: IconCloudRain, forecast: IconTelescope,
  price: IconCoins, calendar: IconCalendarEvent, checks: IconClipboardCheck,
};

const GRADES: Record<Grade, { icon: Icon; label: string }> = {
  good: { icon: IconCircleCheck, label: "Good" },
  limited: { icon: IconAlertTriangle, label: "Limited" },
  action: { icon: IconKey, label: "Action required" },
  none: { icon: IconCircleX, label: "Not available" },
  waiting: { icon: IconLoader2, label: "Checking" },
};

export function SourceQuality({ qualities, onKey }: { qualities: Quality[]; onKey: () => void }) {
  return (
    <section className="quality" aria-labelledby="quality-title">
      <h2 id="quality-title">Quality of the sources here</h2>
      <ul className="sources" aria-live="polite">
        {qualities.map(({ id, title, source, grade, reason, facts }) => {
          const SourceIcon = SOURCE_ICONS[id];
          const { icon: GradeIcon, label } = GRADES[grade];
          return (
            <li key={id} className={`source ${grade}`}>
              <SourceIcon className="source-icon" size={24} stroke={1.75} aria-hidden />
              <div className="what">
                <h3>{title}</h3>
                <span>{source}</span>
              </div>
              <span className="grade"><GradeIcon size={18} aria-hidden />{label}</span>
              <div className="why">
                <p>{reason}</p>
                {facts.length > 0 && <p className="facts">{facts.map((fact) => <span key={fact}>{fact}</span>)}</p>}
                {grade === "action" && <button type="button" className="secondary" onClick={onKey}><IconKey size={18} aria-hidden />Add your key or get one</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
