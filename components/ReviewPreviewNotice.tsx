/** Server-rendered only. Production has no banner, CSS or client script. */
export default function ReviewPreviewNotice() {
  if (process.env.FILECOMPRESSER_REVIEW_PREVIEW !== 'true') return null
  return (
    <aside aria-label="Content review preview" style={{ margin: 0, padding: '12px 24px', background: '#fff9e8', color: '#5d4010', borderBottom: '1px solid #dacda6', fontSize: 14, lineHeight: 1.5 }}>
      <strong>Review preview.</strong> Unpublished content may appear here. Changes go live only after approval and successful publication.
    </aside>
  )
}
