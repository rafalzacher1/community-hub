import React, { Suspense, lazy, useEffect, useState } from 'react';

const MemberForm = lazy(() => import('./forms/Member'));
const AlumniForm = lazy(() => import('./forms/Alumni'));
const BranchForm = lazy(() => import('./forms/Branch'));

export default function Example() {
  const [formData, setFormData] = useState({
    membership: '',
    firstName: '',
    lastName: '',
    password: '',
    about: '',
    photo: '',
    email: '',
    studentEmail: '',
    country: '',
    city: '',
    dob: '',
    spaceWord: '',
    website: '',
    facebook: '',
    twitterX: '',
    instagram: '',
    linkedin: '',
    comments: '',
  });

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;

    console.log(JSON.stringify(formData));

    setFormData((prevData) => ({
      ...prevData,
      [name]: value
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const response = await fetch('/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
      } else {
        setMessage(data.message);

        setTimeout(() => {
          window.location.href = '/login';
        }, 1000);
      }
    } catch (error) {
      setError('An error occurred while submitting the form.');
    }
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const plan = urlParams.get('plan');
    if (plan) {
      setFormData(prevData => ({ ...prevData, membership: plan }));
    }
  }, []);

  const renderForm = () => {
    switch (formData.membership) {
      case 'member':
        return <MemberForm formData={formData} handleChange={handleChange} />;
      case 'branch':
        return <BranchForm />;
      case 'alumni':
        return <AlumniForm />;
      default:
        return null;
    }
  };

  return (
    <div className="bg-white mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-center my-12 border-y border-gray-900/10 py-8 sm:py-16">
            <div className="mx-auto w-full max-w-xs">
              <div>
                <label htmlFor="membership" className="block text-sm font-medium leading-6 text-gray-900">
                  Membership Type
                </label>
                <select
                  id="membership"
                  name="membership"
                  className="mt-2 block w-full rounded-md border-0 py-1.5 pl-3 pr-10 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-indigo-600 sm:text-sm sm:leading-6"
                  value={formData.membership}
                  onChange={handleChange}
                >
                  <option value="" disabled>Please select a membership below</option>
                  <option value="member">Member</option>
                  <option value="branch">Branch</option>
                  <option value="alumni">Alumni & Friends</option>
                </select>
              </div>
            </div>
          </div>

          <Suspense>
            {renderForm()}
          </Suspense>

          {formData.membership && (
            <div id="submit" className="mt-6 flex items-center justify-end gap-x-6">
              <button
                type="submit"
                className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Save
              </button>
            </div>
          )}
        </form>

        {message ? (
          <p className="mt-4 text-green-600">{message}</p>
        ) : (
          error && <p className="mt-4 text-red-600">{error}</p>
        )}
      </div>
    </div>
  );
}
