import type { WorkbookBlockV1 } from "@/lib/workbook/document-v1";

type GuitarTab = Extract<WorkbookBlockV1, { type: "guitar_tab" }>;

export function DisplayTab({
  block,
  numberColumns = false,
}: {
  block: GuitarTab;
  numberColumns?: boolean;
}) {
  const lineLength = block.positions_per_line ?? 16;
  const strings = [...block.tuning.strings_low_to_high].reverse();
  const systems = Array.from({ length: Math.ceil(block.events.length / lineLength) }, (_, index) =>
    block.events.slice(index * lineLength, (index + 1) * lineLength),
  );
  return (
    <figure className="workbook-display-tab">
      <figcaption>Tablature · {block.tuning.display_name}</figcaption>
      {systems.map((events, index) => (
        <div
          className="workbook-display-tab__scroll"
          role="region"
          aria-label={`Tablature system ${index + 1}`}
          tabIndex={0}
          key={index}
        >
          <table
            aria-label={`Guitar tablature system ${index + 1}`}
            style={
              numberColumns
                ? undefined
                : { minWidth: `${Math.max(14, events.length * 1.8 + 3)}rem` }
            }
          >
            {numberColumns && (
              <thead>
                <tr>
                  <th scope="col">String</th>
                  {events.map((event) => (
                    <th scope="col" key={event.id} aria-label={`Column ${event.ordinal + 1}`}>
                      {event.ordinal + 1}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {strings.map((string) => (
                <tr key={string.string_number}>
                  <th
                    scope="row"
                    aria-label={`String ${string.string_number}, ${string.open_pitch}`}
                  >
                    {string.open_pitch}
                  </th>
                  {events.map((event) => {
                    const note = event.notes.find((n) => n.string_number === string.string_number);
                    const value =
                      note?.state === "OPEN"
                        ? "0"
                        : note?.state === "MUTED"
                          ? "x"
                          : note?.state === "FRETTED"
                            ? note.fret
                            : "";
                    return (
                      <td key={event.id}>
                        <span>{value}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </figure>
  );
}
