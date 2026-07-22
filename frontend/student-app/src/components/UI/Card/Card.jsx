function Card({ children, className = "" }) {
  return (
    <div
      className={`
        bg-white/90
        backdrop-blur-md
        rounded-3xl
        shadow-2xl
        p-8
        border border-gray-200
        ${className}
      `}
    >
      {children}
    </div>
  );
}

export default Card;