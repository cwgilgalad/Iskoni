// "Report a mistake" (a prefilled GitHub issue, opened in a new tab) and "Copy the report", which
// end every note and dictionary page. The versions come from version.json.
import { useEffect, useState } from "preact/hooks";
import { loadVersion, reportText, reportUrl, type Report, type Version } from "../lib/report";

export type PageReport = Omit<Report, "app" | "data">;

export default function ReportLinks({ report }: { report: PageReport }) {
  const [version, setVersion] = useState<Version>();
  const [copied, setCopied] = useState<"yes" | "no">();
  useEffect(() => {
    let live = true;
    loadVersion().then((v) => live && setVersion(v));
    return () => {
      live = false;
    };
  }, []);
  const full: Report = { ...report, app: version?.app ?? "unknown", data: version?.data ?? "unknown" };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reportText(full));
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };
  return (
    <div class="report">
      <a href={reportUrl(full)} target="_blank" rel="noopener noreferrer">
        Report a mistake
      </a>
      <button type="button" class="copy" onClick={copy}>
        Copy the report
      </button>
      <span class="soft" role="status">
        {copied === "yes" ? "Copied." : copied === "no" ? "Couldn't copy. Select the report below and copy it." : ""}
      </span>
      {copied === "no" && <textarea readOnly rows={7} aria-label="The report" value={reportText(full)} />}
    </div>
  );
}
