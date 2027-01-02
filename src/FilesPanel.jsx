import { FileButton, FileName, TrackHeight } from './FileControls.jsx'
import { indexExtensions } from './samtools.js'

function Index({ alignment, isBuilding, disabled, onChoose, onRemove }) {
  if (alignment.index) return <FileName name={alignment.index.name} disabled={disabled} onRemove={onRemove} />
  return (
    <div className="file-name">
      <span role="status">{isBuilding ? <><i className="spinner" />building the index…</> : 'index built here'}</span>
      <FileButton
        className="link"
        label={`Choose the index of ${alignment.file.name}`}
        text="choose index"
        accept={indexExtensions(alignment.file).join()}
        disabled={disabled}
        onChoose={([file]) => onChoose(file)}
      />
    </div>
  )
}

function Genome({ reference, disabled, onUseHg38, onRemove }) {
  if (!reference) {
    return (
      <div className="file-name">
        <span>no genome</span>
        <button className="link" disabled={disabled} onClick={onUseHg38}>use hg38</button>
      </div>
    )
  }
  return (
    <>
      <FileName name={reference.name} disabled={disabled} onRemove={onRemove} />
      {reference.fastaURL && <div className="file-name"><span>{reference.indexName ?? 'index built here'}</span></div>}
    </>
  )
}

function RefSeq({ name, isShown, disabled, onShow }) {
  if (isShown) return <div><FileName name={name} disabled={disabled} onRemove={() => onShow(false)} /></div>
  return (
    <div>
      <div className="file-name">
        <span>no RefSeq annotation</span>
        <button className="link" disabled={disabled} onClick={() => onShow(true)}>use {name}</button>
      </div>
    </div>
  )
}

export default function FilesPanel({ reference, refSeq, openingGenome, alignments, indexing, extras, preparing, heights, names, disabled, onExample, onClearData, onUseHg38, onRemoveGenome, onCancelGenome, onShowRefSeq, onAdd, onHeight, onName, onChooseIndex, onRemoveAlignment, onRemoveIndex, onRemoveTrack }) {
  const hasFiles = alignments.length + extras.length + preparing.length > 0
  return (
    <>
      <div className="shortcuts">
        <button className="link" disabled={disabled} aria-haspopup="menu" onClick={onExample}>Load example data</button>
        <button className="link" disabled={disabled} onClick={onClearData}>Clear data</button>
      </div>
      <details className="panel" open>
        <summary>Tracks</summary>
        <div className="file-row">
          <p className="hint">FASTA, BAM, CRAM, VCF, BED, GFF, bigWig and others</p>
          <FileButton className={hasFiles ? 'button' : 'button main'} label="Add track files" text="Add files" multiple disabled={disabled} onChoose={onAdd} />
        </div>
        <div className="genome">
          <Genome reference={reference} disabled={disabled} onUseHg38={onUseHg38} onRemove={onRemoveGenome} />
          {openingGenome && (
            <div>
              <FileName name={openingGenome} disabled={disabled} onRemove={onCancelGenome} />
              <div className="file-name"><span role="status"><i className="spinner" />opening…</span></div>
            </div>
          )}
          {reference?.isGrch38 && <RefSeq {...refSeq} disabled={disabled} onShow={onShowRefSeq} />}
        </div>
        {hasFiles && (
          <>
            <p className="heights hint"><span>Click a name to change it</span>Height (px)</p>
            <ul className="file-list">
              {alignments.map((alignment, i) => (
                <li key={i}>
                  <FileName name={alignment.file.name} shownName={names.get(alignment.file) || undefined} disabled={disabled} onRename={name => onName(alignment.file, name)} onRemove={() => onRemoveAlignment(alignment)}>
                    <TrackHeight name={alignment.file.name} value={heights.get(alignment.file)} disabled={disabled} onChange={height => onHeight(alignment.file, height)} />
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
                  <FileName name={extra.name ?? extra.file.name} shownName={names.get(extra.file) || undefined} disabled={disabled} onRename={name => onName(extra.file, name)} onRemove={() => onRemoveTrack(extra)}>
                    <TrackHeight name={extra.name ?? extra.file.name} value={heights.get(extra.file)} disabled={disabled} onChange={height => onHeight(extra.file, height)} />
                  </FileName>
                  {extra.name && <div className="file-name"><span>index built here</span></div>}
                </li>
              ))}
              {preparing.map(({ id, file, build, step }) => (
                <li key={id}>
                  <FileName name={file.name} disabled={disabled} onRemove={() => build.abort()} />
                  <div className="file-name"><span role="status"><i className="spinner" />{step || 'starting'}…</span></div>
                </li>
              ))}
            </ul>
          </>
        )}
      </details>
    </>
  )
}
