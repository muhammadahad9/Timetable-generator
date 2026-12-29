import PageHeader from '../components/PageHeader.jsx';
import PasswordForm from '../components/PasswordForm.jsx';

export default function Account({ onUser }) {
  return (
    <>
      <PageHeader title="Change Password" subtitle="Keep your account safe" />
      <div className="card narrow"><PasswordForm onDone={onUser} /></div>
    </>
  );
}
