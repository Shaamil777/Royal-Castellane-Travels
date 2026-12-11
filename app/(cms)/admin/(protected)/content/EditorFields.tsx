import type { ContentResource, ContentRow } from "@/lib/cms/content-validation";
import { approvedDestinations, type EditorField } from "@/lib/cms/website-editor";
import { MediaPicker } from "../media/MediaPicker";
import styles from "./editor.module.css";

export function EditorFields({ fields, row, prefix, position, positionOptions }: {
  fields: readonly EditorField[];
  row?: ContentRow<ContentResource>;
  prefix: string;
  position?: number;
  positionOptions?: readonly { value: string; label: string }[];
}) {
  const data: Record<string, unknown> = row ?? {};
  return (
    <div className={styles.fields}>
      {fields.map((field) => {
        const fallback =
          field.key === "visible"
            ? true
            : field.key === "is_primary" || field.key === "featured" || field.key === "hero_video_enabled"
              ? false
              : field.key === "position"
                ? (position ?? 10)
                : "";
        const saved = field.key === "position" && position !== undefined ? position : data[field.key];
        const value = field.type === "list-items" && Array.isArray(saved) ? saved.join("\n") : String(saved ?? fallback);
        const multiline = field.type === "textarea" || field.type === "list-items";
        const hint = field.hint ? prefix + "-" + field.key + "-hint" : undefined;
        const common = { name: field.key, required: field.required, defaultValue: value, "aria-describedby": hint };
        const useFriendlyPosition = field.key === "position" && positionOptions && positionOptions.length > 0;
        const choices = useFriendlyPosition ? positionOptions : field.type === "destination" ? approvedDestinations : (field.options ?? []);
        if (field.type === "media") {
          return (
            <div className={styles.wide} key={field.key}>
              <span>{field.label}{field.required && <span className={styles.required}> Required</span>}</span>
              <MediaPicker {...common} options={field.options ?? []} mediaKind={field.mediaKind} />
              {field.hint && <small id={hint}>{field.hint}</small>}
            </div>
          );
        }
        return (
          <label className={multiline ? styles.wide : undefined} key={field.key}>
            <span>{useFriendlyPosition ? "Display order" : field.label}{field.required && <span className={styles.required}> Required</span>}</span>
            {multiline ? <textarea {...common} rows={field.key === "body" ? 5 : 3} maxLength={field.maxLength} />
              : useFriendlyPosition || field.type === "select" || field.type === "destination" || field.type === "category" ? (
                <select {...common}>
                  {!useFriendlyPosition && (
                    <option value="" disabled={field.required}>{"Choose " + field.label.toLowerCase()}</option>
                  )}
                  {value && !choices.some((choice) => choice.value === value) && (
                    <option value={value}>{(field.type === "destination" ? "Existing destination · " : "") + value}</option>
                  )}
                  {choices.map(({ value: option, label }) => <option key={option} value={option}>{label}</option>)}
                </select>
              ) : <input {...common} type={field.type ?? "text"} maxLength={field.maxLength}
                min={field.type === "number" ? (field.min ?? 0) : undefined} max={field.type === "number" ? (field.max ?? 1000000) : undefined}
                step={field.type === "number" ? field.step : undefined} />}
            {field.hint && <small id={hint}>{field.hint}</small>}
          </label>
        );
      })}
    </div>
  );
}
