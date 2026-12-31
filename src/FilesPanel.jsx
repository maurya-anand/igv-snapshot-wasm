import { FileButton, FileName, TrackHeight } from './FileControls.jsx'

function Index({ alignment, isBuilding, disabled, onChoose, onRemove }) {
  if (alignment.index) return <FileName name={alignment.index.name} disabled={disabled} onRemove={onRemove} />
  return (
    <div className="file-name">
      <span role="status">{isBuilding ? 'building the index…' : 'index built here'}</span>
      <FileButton
        className="link"
        label={`Choose the index of ${alignment.file.name}`}
        text="choose index"
        accept=".bai,.csi,.crai"
        disabled={disabled}
        onChoose={([file]) => onChoose(file)}
      />
    </div>
  )
}

export default function FilesPanel({ example, reference, alignments, indexing, extras, preparing, heights, disabled, onExample, onReference, onAdd, onHeight, onChooseIndex, onRemoveAlignment, onRemoveIndex, onRemoveTrack }) {
  return (
    <>
      <div className="panel">
        <button disabled={disabled} onClick={onExample}>Load example data</button>
        {example && <p className="hint">Example data. Add your own files to replace it.</p>}
      </div>
      <details className="panel" open>
        <summary>Genome</summary>
        <div className="file-row">
          <p className="hint">{reference.fastaURL ? 'Your own FASTA' : 'hg38, read from UCSC, which sees the regions you view'}</p>
          <FileButton label="Choose a FASTA file" text="Use my FASTA" accept=".fa,.fasta,.fna,.fai" multiple disabled={disabled} onChoose={onReference} />
        </div>
        {reference.fastaURL && <FileName name={reference.name} disabled={disabled} onRemove={() => onReference(null)} />}
      </details>
      <details className="panel" open>
        <summary>Tracks</summary>
        <div className="file-row">
          <p className="hint">BAM, CRAM, VCF, BED, GFF, bigWig and others</p>
          <FileButton label="Add track files" text="Add files" multiple disabled={disabled} onChoose={onAdd} />
        </div>
        {alignments.length + extras.length + preparing.length > 0 && (
          <>
            <p className="heights hint">Height (px)</p>
            <ul className="file-list">
              {alignments.map((alignment, i) => (
                <li key={i}>
                  <FileName name={alignment.file.name} disabled={disabled} onRemove={() => onRemoveAlignment(alignment)}>
                    <TrackHeight name={alignment.file.name} min={50} value={heights.get(alignment.file)} disabled={disabled} onChange={height => onHeight(alignment.file, height)} />
                  </FileName>
                  <Index
                    alignment={alignment}
                    isBuilding={indexing.includes(alignment)}
                    disabled={disabled}
                    onChoose={file => onChooseIndex(alignment, file)}
                    onRemove={() => onRemoveIndex(alignment)}
                  />
                </li>
              ))}
              {extras.map(extra => (
                <li key={extra.id}>
                  <FileName name={extra.name ?? extra.file.name} disabled={disabled} onRemove={() => onRemoveTrack(extra)}>
                    <TrackHeight name={extra.name ?? extra.file.name} min={20} value={heights.get(extra.file)} disabled={disabled} onChange={height => onHeight(extra.file, height)} />
                  </FileName>
                  {extra.name && <div className="file-name"><span>index built here</span></div>}
                </li>
              ))}
              {preparing.map(({ id, file, build, step }) => (
                <li key={id}>
                  <FileName name={file.name} disabled={disabled} onRemove={() => build.abort()} />
                  <div className="file-name"><span role="status">{step || 'starting'}…</span></div>
                </li>
              ))}
            </ul>
          </>
        )}
      </details>
    </>
  )
}
