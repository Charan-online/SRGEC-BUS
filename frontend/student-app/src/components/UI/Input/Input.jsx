function Input({
  type = "text",
  placeholder,
  value,
  onChange,
  className = "",
  ...props
}) {
  return (
    <input
      {...props}
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      className={`
        w-full
        px-4
        py-3
        border
        border-gray-300
        rounded-xl
        outline-none
        transition-all
        duration-300
        focus:border-blue-600
        focus:ring-4
        focus:ring-blue-100
        text-gray-800
        placeholder:text-gray-400
        ${className}
      `}
    />
  );
}

export default Input;