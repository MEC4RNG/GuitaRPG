import Link from "next/link";
import { describeActivity, type CodexActivity } from "@/lib/workbook/codex-activity";
import styles from "./workbook-arpeggio.module.css";

export function WorkbookActivityLink({
  activity,
  pageId,
  blockId,
}: {
  activity: CodexActivity;
  pageId: string;
  blockId: string;
}) {
  const params = new URLSearchParams({ workbookPage: pageId, block: blockId });
  return (
    <Link className="text-link" href={`/prototype/codex-v2/workbook-activity?${params}`}>
      Open {describeActivity(activity).noun} in the Codex
    </Link>
  );
}

export function WorkbookActivitySummary({ activity }: { activity: CodexActivity }) {
  const { title, details, table } = describeActivity(activity);
  return (
    <figure className={styles.phrase}>
      <figcaption>
        <strong>{title}</strong>
      </figcaption>
      {details.map((detail, i) => (
        <p key={i}>{detail}</p>
      ))}
      {table && (
        <div className="workbook-tab-scroll" role="region" aria-label={table.caption} tabIndex={0}>
          <table className={styles.tab}>
            <caption>{table.caption}</caption>
            <thead>
              <tr>
                {table.columns.map((c, i) => (
                  <th scope="col" key={i}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((value, j) =>
                    j === 0 ? (
                      <th scope="row" key={j}>
                        {value}
                      </th>
                    ) : (
                      <td key={j}>{value}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
