import { blockFields, blockKinds, isBlockKind, type BlockKind } from "@/lib/cms/blog-editor";
import type { ContentRow } from "@/lib/cms/content-validation";
import { DraftForm } from "../content/DraftForm";
import { EditorFields } from "../content/EditorFields";
import { articlePath, mediaField, type BlogMedia } from "./BlogForms";
import styles from "../content/editor.module.css";
import journal from "./journal.module.css";

type Block = ContentRow<"article_blocks">;
const endpoint = "/api/admin/blog/blocks";

function blockLabel(block: Block) {
  if (block.kind === "heading") return "H" + String(block.heading_level) + " heading";
  if (block.kind === "list") return block.list_style === "numbered" ? "Numbered list" : "Bulleted list";
  return isBlockKind(block.kind) ? blockKinds[block.kind] : "Block";
}

function ImageDetails({ block, media }: { block: Block; media: BlogMedia }) {
  const asset = media.find(({ id }) => id === block.media_id);
  const alt = block.image_alt ?? asset?.alt;
  const width = block.image_width ?? asset?.width;
  const height = block.image_height ?? asset?.height;
  return (
    <dl className={journal.readout}>
      <dt>Image reference</dt><dd>{asset?.asset_key ?? "Media unavailable"}</dd>
      <dt>Alt text</dt><dd>{alt ?? "Unavailable"}</dd>
      <dt>Dimensions</dt><dd>{width && height ? String(width) + " × " + String(height) + " px" : "Unavailable"}</dd>
      {block.caption && <><dt>Caption</dt><dd>{block.caption}</dd></>}
    </dl>
  );
}

export function PublishedBlocks({ blocks, media }: { blocks: Block[]; media: BlogMedia }) {
  return (
    <section className={styles.card} aria-labelledby="published-body">
      <h2 id="published-body">Article blocks</h2>
      {!blocks.length && <p className={styles.empty}>This article has no body blocks.</p>}
      <ol>
        {blocks.map((block) => {
          const List = block.list_style === "numbered" ? "ol" : "ul";
          return (
            <li key={block.id}>
              <strong>{blockLabel(block)}</strong>
              {block.body && <p className={journal.blockText}>{block.body}</p>}
              {Array.isArray(block.items) && <List>{block.items.map((item, index) => <li key={index}>{item}</li>)}</List>}
              {block.kind === "image" && <ImageDetails block={block} media={media} />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function BlockForm({ articleId, kind, block, media, position }: {
  articleId: string; kind: BlockKind; block?: Block; media: BlogMedia; position: number;
}) {
  return (
    <DraftForm endpoint={endpoint} returnPath={articlePath(articleId)} kind="save" id={block?.id}
      revision={block?.revision} parent={block ? undefined : articleId}
      fixedFields={block ? undefined : { block_type: kind }} label={block ? "Save block" : "Add block"}>
      {block?.kind === "image" && <ImageDetails block={block} media={media} />}
      <EditorFields fields={blockFields(kind).map((field) => mediaField(field, media))}
        row={block} prefix={block?.id ?? "new-" + kind} position={position} />
    </DraftForm>
  );
}

export function DraftBlocks({ articleId, blocks, media, canDelete, removed }: {
  articleId: string; blocks: Block[]; media: BlogMedia; canDelete: boolean; removed: boolean;
}) {
  const nextPosition = Math.min(1000000, (blocks.at(-1)?.position ?? 0) + 10);
  return (
    <section className={styles.card} aria-labelledby="draft-body">
      <h2 id="draft-body">Article body</h2>
      <p className={styles.description}>Blocks appear in position order. Use positions like 10, 20, and 30 to leave room to insert blocks between them.</p>
      {removed && canDelete && <p className={styles.empty} role="status">Block removed.</p>}
      {!blocks.length && <p className={styles.empty}>No body blocks yet. Choose a block type below.</p>}
      <div className={styles.records}>
        {blocks.map((block) => isBlockKind(block.kind) && (
          <details key={block.id} className={styles.record}>
            <summary>
              <span>{blockLabel(block)}{block.body ? " · " + String(block.body).slice(0, 54) : ""}</span>
              <span className={styles.meta}>Position {block.position}{!block.visible ? " · Hidden" : ""}</span>
            </summary>
            <div className={styles.recordBody}>
              <BlockForm articleId={articleId} kind={block.kind} block={block} media={media} position={block.position} />
              {canDelete && (
                <details key={block.revision} className={styles.add}>
                  <summary>Remove block</summary>
                  <div className={styles.recordBody}>
                    <DraftForm endpoint={endpoint} returnPath={articlePath(articleId)} kind="delete" deleteDraft
                      id={block.id} revision={block.revision} label="Confirm removal">
                      <p className={styles.description}>Remove this block from the draft.</p>
                    </DraftForm>
                  </div>
                </details>
              )}
            </div>
          </details>
        ))}
      </div>
      <div className={styles.group}>
        <h3>Add to the article body</h3>
        {(Object.entries(blockKinds) as [BlockKind, string][]).map(([kind, label]) => (
          <details key={kind} className={styles.add}>
            <summary>Add {label.toLowerCase()}</summary>
            <div className={styles.recordBody}><BlockForm articleId={articleId} kind={kind} media={media} position={nextPosition} /></div>
          </details>
        ))}
      </div>
    </section>
  );
}
