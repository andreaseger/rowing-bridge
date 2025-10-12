interface AntButtonProps {
  onClick: () => void;
  className?: string;
  title?: string;
  disabled?: boolean;
}

const icon = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 576 576"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <g fill="#0a0a0d">
      <path d="M448.473 97.013v50.438h-50.47v36.377h50.47v50.455h36.396v-50.455h50.464v-36.377H484.87V97.013h-36.396M310.499 136.659c0-32.424-26.22-58.732-58.758-58.732-32.37 0-58.686 26.308-58.686 58.732 0 32.405 26.316 58.721 58.686 58.721 2.371 0 4.611-.123 6.982-.41l27.138 70.943c-23.665 12.582-42.86 32.624-54.137 57.087l-73.604-26.937c0-32.424-26.334-58.732-58.713-58.732-32.415 0-58.74 26.308-58.74 58.732 0 32.449 26.325 58.713 58.74 58.713 20.91 0 39.29-10.875 49.702-27.428l73.447 23.901a123.65 123.65 0 0 0-2.257 23.588c0 68.075 55.161 123.236 123.192 123.236 68.074 0 123.174-55.161 123.174-123.236 0-68.032-55.1-123.158-123.174-123.158a124.377 124.377 0 0 0-29.816 3.613l-27.296-71.153c14.584-10.683 24.12-27.962 24.12-47.48" />
    </g>
  </svg>
);

export default function AntButton({
  onClick,
  className = "",
  title,
  disabled = false,
}: AntButtonProps) {
  return (
    <button
      onClick={onClick}
      className={className}
      aria-label="ANT"
      disabled={disabled}
      title={title || "ANT"}
    >
      {icon()}
    </button>
  );
}
