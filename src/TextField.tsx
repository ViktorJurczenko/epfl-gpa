interface TextFieldProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder: string;
  onFocus: () => void;
}

function TextField({ value = '', onChange, placeholder = 'Enter text...', onFocus }: TextFieldProps) {
    
    return (
      <>
      <input
        type="text"
        className="form-control"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => onFocus()}
        placeholder={placeholder}
      />
      </>
    );
}

export default TextField;