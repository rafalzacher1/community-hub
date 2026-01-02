import React from 'react';

export default function Example() {
  return (
    <div class="flex items-center justify-center bg-white p-8">
      <div class="mx-auto w-full max-w-xs">
        <div>
          <label htmlFor="location" className="block text-sm font-medium leading-6 text-gray-900">
            Membership Type
          </label>
          <select
            id="location"
            name="location"
            defaultValue="Canada"
            className="mt-2 block w-full rounded-md border-0 py-1.5 pl-3 pr-10 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-indigo-600 sm:text-sm sm:leading-6"
          >
            <option>Member</option>
            <option>Branch</option>
            <option>Alumni & Friends</option>
          </select>
        </div>
      </div>
    </div>
  )
}