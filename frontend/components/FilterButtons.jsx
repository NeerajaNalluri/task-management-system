// options: [{ value, label }]
export default function FilterButtons({ options, value, onChange }) {
  return (
    <div className="filters">
      {options.map((o) => (
        <button key={o.value} className={`filter${value === o.value ? " active" : ""}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
