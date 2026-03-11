'use client';

import { useState, useCallback } from 'react';

import { Button, Input } from '@/components/atoms';

import styles from './search-bar.module.css';

interface SearchBarProps {
  placeholder?: string;
  onSearch: (query: string) => void;
}

export function SearchBar({
  placeholder = 'Search...',
  onSearch,
}: SearchBarProps): React.ReactElement {
  const [query, setQuery] = useState('');

  const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>): void => {
    setQuery(event.target.value);
  }, []);

  const handleSubmit = useCallback((): void => {
    if (query.trim()) {
      onSearch(query.trim());
    }
  }, [query, onSearch]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>): void => {
      if (event.key === 'Enter') {
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  return (
    <div className={styles.container}>
      <Input
        placeholder={placeholder}
        value={query}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />
      <Button onClick={handleSubmit}>Search</Button>
    </div>
  );
}
