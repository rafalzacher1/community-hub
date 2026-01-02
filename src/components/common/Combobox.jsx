import React, { useEffect, useState } from 'react';
import { Combobox, ComboboxButton, ComboboxInput, ComboboxOption, ComboboxOptions, Label } from '@headlessui/react'
import { CheckIcon, ChevronUpDownIcon } from '@heroicons/react/20/solid'

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

// Combobox Component
export default function Example({ sectionTitle, onLinkSelect }) {
  const [links, setLinks] = useState([]);
  const [selectedLink, setSelectedLink] = useState(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    async function fetchPages() {
      try {
        const response = await fetch('/api/pages');
        const pages = await response.json();
        const links = pages.map(page => ({
          name: page.title, slug: page.slug, online: page.status === "active"
        }));

        setLinks(links);
      } catch (error) {
        console.error('Error fetching pages:', error);
      }
    }
    fetchPages();
  }, []);

  const filteredLinks =
    query === ''
      ? links
      : links.filter((link) => {
        return link.name.toLowerCase().includes(query.toLowerCase())
      });

  const handleChange = (link) => {
    setSelectedLink(link);
    onLinkSelect(sectionTitle, link); // Pass section title and selected link to parent
  };

  return (
    <Combobox value={selectedLink} onChange={handleChange}>
      <div className="relative mt-2">
        <ComboboxInput
          className="w-full rounded-md border-0 bg-white py-1.5 pl-3 pr-12 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm/6"
          onChange={(event) => setQuery(event.target.value)}
          onBlur={() => setQuery('')}
          displayValue={(link) => link?.name}
        />
        <ComboboxButton className="absolute inset-y-0 right-0 flex items-center rounded-r-md px-2 focus:outline-none">
          <ChevronUpDownIcon className="h-5 w-5 text-gray-400" aria-hidden="true" />
        </ComboboxButton>

        {filteredLinks.length > 0 && (
          <ComboboxOptions className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white py-1 text-base shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm">
            {filteredLinks.map((link) => (
              <ComboboxOption
                key={link.name}
                value={link}
                className="group relative cursor-default select-none py-2 pl-3 pr-9 text-gray-900 data-[focus]:bg-indigo-600 data-[focus]:text-white"
              >
                <div className="flex items-center">
                  <span
                    className={`inline-block h-2 w-2 flex-shrink-0 rounded-full ${link.online ? 'bg-green-400' : 'bg-gray-200'}`}
                    aria-hidden="true"
                  />
                  <span className="ml-3 truncate group-data-[selected]:font-semibold">
                    {link.name}
                    <span className="sr-only"> is {link.online ? 'online' : 'offline'}</span>
                  </span>
                </div>

                <span className="absolute inset-y-0 right-0 hidden items-center pr-4 text-indigo-600 group-data-[selected]:flex group-data-[focus]:text-white">
                  <CheckIcon className="h-5 w-5" aria-hidden="true" />
                </span>
              </ComboboxOption>
            ))}
          </ComboboxOptions>
        )}
      </div>
    </Combobox>
  );
}
