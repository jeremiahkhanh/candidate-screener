const FIELDS = [
  {
    name: 'jobTitle',
    label: 'Job title',
    placeholder: 'Senior Backend Engineer',
    required: true,
  },
  {
    name: 'requiredSkills',
    label: 'Required skills',
    placeholder: 'Go, PostgreSQL, Kubernetes, distributed systems',
    hint: 'Comma-separated.',
    required: true,
    textarea: true,
  },
  {
    name: 'minYearsExperience',
    label: 'Minimum years of experience',
    placeholder: '5',
    type: 'number',
    min: 0,
  },
  { name: 'location', label: 'Location', placeholder: 'Austin, TX or remote (US)' },
]

export default function CriteriaForm({ criteria, onChange, disabled }) {
  const update = (name) => (event) => onChange({ ...criteria, [name]: event.target.value })

  return (
    <section className="panel">
      <h2>
        <span className="step">1</span> Job criteria
      </h2>

      <div className="grid">
        {FIELDS.map((field) => (
          <label key={field.name} className={field.textarea ? 'span-2' : undefined}>
            <span className="label-text">
              {field.label}
              {field.required && <em aria-hidden="true"> *</em>}
            </span>
            {field.textarea ? (
              <textarea
                rows={2}
                value={criteria[field.name]}
                onChange={update(field.name)}
                placeholder={field.placeholder}
                disabled={disabled}
              />
            ) : (
              <input
                type={field.type ?? 'text'}
                min={field.min}
                value={criteria[field.name]}
                onChange={update(field.name)}
                placeholder={field.placeholder}
                disabled={disabled}
              />
            )}
            {field.hint && <small>{field.hint}</small>}
          </label>
        ))}

        <fieldset className="span-2 salary">
          <legend>Salary range</legend>
          <div className="salary-inputs">
            <label>
              <span className="label-text">Minimum</span>
              <input
                type="number"
                min="0"
                value={criteria.salaryMin}
                onChange={update('salaryMin')}
                placeholder="140000"
                disabled={disabled}
              />
            </label>
            <label>
              <span className="label-text">Maximum</span>
              <input
                type="number"
                min="0"
                value={criteria.salaryMax}
                onChange={update('salaryMax')}
                placeholder="180000"
                disabled={disabled}
              />
            </label>
          </div>
        </fieldset>

        <label className="span-2">
          <span className="label-text">Additional notes</span>
          <textarea
            rows={2}
            value={criteria.notes}
            onChange={update('notes')}
            placeholder="Anything else that should influence scoring — team context, must-haves, deal-breakers."
            disabled={disabled}
          />
        </label>
      </div>
    </section>
  )
}
