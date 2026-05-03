import { useState, useEffect, useRef } from 'react';
import TextField from './TextField';
import ListSelect from './ListSelect';

interface AutoCompleteAccordionProps {
  suggestions: string[];
  placeholder?: string;
  selectedItem: string;
  setSelectedItem: (s: string) => void;
  onSelect?: (value: string) => void;
}

function AutoCompleteField({ suggestions, placeholder = 'Search...', setSelectedItem, onSelect }: AutoCompleteAccordionProps) {
  const [inputValue, setInputValue] = useState('');
  const [displayed, setDisplayed] = useState('');
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([]);
  const [showList, setShowList] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

   const handleInputChange = (value: string) => {
    setInputValue(value);
    setDisplayed(value);
  };

  const handleItemSelect = (item: string) => {
    setInputValue(item);
    setDisplayed(item);
    setSelectedItem(item);
    setShowList(false);
    if (onSelect) {
      onSelect(item);
    }
  };

  // Filter suggestions based on input
  useEffect(() => {
    if (displayed.length > 0) {
      // Create a case-insensitive regex pattern
      const regexPattern = new RegExp(displayed, 'i');
      // Filter suggestions that match the regex
      const filtered = suggestions.filter(s =>
        regexPattern.test(s)
      );
      setFilteredSuggestions(filtered.slice(0, 6));
      setShowList(true);
    } else {
      setFilteredSuggestions(suggestions.slice(0, 6));
      setShowList(true);
    }
  }, [inputValue, suggestions]);

  // Close accordion when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setShowList(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!filteredSuggestions.length) return;

      let currentIndex = filteredSuggestions.indexOf(inputValue);

      // Handle ArrowDown: Move to next suggestion
      if (e.key === 'ArrowDown') {
        e.preventDefault(); // Prevent cursor movement
        if (currentIndex === -1) {
          // If inputValue is not in suggestions, start from the first suggestion
          setInputValue(filteredSuggestions[0]);
        } else if (currentIndex < filteredSuggestions.length - 1) {
          setInputValue(filteredSuggestions[currentIndex + 1]);
        }
      }
      // Handle ArrowUp: Move to previous suggestion
      else if (e.key === 'ArrowUp') {
        e.preventDefault(); // Prevent cursor movement
        if (currentIndex === -1) {
          // If inputValue is not in suggestions, start from the last suggestion
          setInputValue(filteredSuggestions[filteredSuggestions.length - 1]);
        } else if (currentIndex > 0) {
          setInputValue(filteredSuggestions[currentIndex - 1]);
        }
      }
      // Handle Enter: Select the current inputValue
      else if (e.key === 'Enter') {
        e.preventDefault(); // Prevent form submission or newline
        if (filteredSuggestions.includes(inputValue)) {
          handleItemSelect(inputValue);
        }
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
    };
  }, [inputValue, filteredSuggestions, handleItemSelect]);

  return (
    <div className="position-relative" ref={containerRef}>
      <TextField
        value={displayed}
        onChange={handleInputChange}
        placeholder={placeholder}
        onFocus={() => setShowList(true)}
      />
      {showList && (
        <div className="position-absolute w-100">
          <ListSelect
            items={filteredSuggestions}
            selectedItem={inputValue}
            setSelectedItem={setInputValue}
          />
        </div>
      )}
    </div>
  );
}

export default AutoCompleteField;