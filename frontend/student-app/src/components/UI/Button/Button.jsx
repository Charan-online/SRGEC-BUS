function Button({
  children,
  type = "button",
  onClick,
  className = "",
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      onClick={onClick}
      className={`
        w-full
        bg-blue-600
        hover:bg-blue-700
        active:scale-95
        text-white
        font-semibold
        py-3
        rounded-xl
        transition-all
        duration-300
        shadow-lg
        hover:shadow-xl
        ${className}
      `}
    >
      {children}
    </button>
  );
}

export default Button;