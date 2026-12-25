export default function FieldError({ message }) {
  if (!message) return null;
  return (
    <span className="field-error-msg" role="alert">
      {message}
    </span>
  );
}
