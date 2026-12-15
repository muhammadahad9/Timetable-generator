import PageHeader from './PageHeader.jsx';

export default function Placeholder({ title, owner, description }) {
  return (
    <>
      <PageHeader title={title} subtitle={description} />
      <div className="card empty">
        <p>This screen is being built on the <code>{owner}</code> branch.</p>
      </div>
    </>
  );
}
