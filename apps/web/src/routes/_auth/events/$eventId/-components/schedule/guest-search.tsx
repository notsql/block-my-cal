import { Button } from "@bmc/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@bmc/ui/components/input-group";
import { SearchIcon } from "lucide-react";
import type { ChangeEvent } from "react";
import { useEffect, useRef, useState } from "react";

// Finds guests by name or email. The box opens from a button and folds back into it once
// it is left empty, unless it is kept open, as on a phone.
export const GuestSearch = ({
  keepOpen = false,
  onQueryChange,
  query,
}: {
  keepOpen?: boolean;
  onQueryChange: (query: string) => void;
  query: string;
}) => {
  const [isSearching, setIsSearching] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // A search in force keeps its box open; an empty one folds back into the button.
  const showSearch = keepOpen || isSearching || query !== "";

  useEffect(() => {
    if (!isSearching) {
      return;
    }

    input.current?.focus();
  }, [isSearching]);

  const handleQuery = (event: ChangeEvent<HTMLInputElement>) => {
    onQueryChange(event.target.value);
  };
  const openSearch = () => {
    setIsSearching(true);
  };
  const closeSearch = () => {
    setIsSearching(false);
  };

  if (showSearch) {
    return (
      <InputGroup className="bg-card flex-1 sm:max-w-sm">
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          aria-label="Search guests"
          onBlur={closeSearch}
          onChange={handleQuery}
          placeholder="Search by name or email"
          ref={input}
          type="search"
          value={query}
        />
      </InputGroup>
    );
  }

  return (
    <Button
      aria-label="Search guests"
      onClick={openSearch}
      size="icon"
      variant="outline"
    >
      <SearchIcon aria-hidden="true" />
    </Button>
  );
};
