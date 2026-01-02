import React, { useEffect, useState } from 'react';

export default function Example({ user_id }) {
  const [profileInfo, setProfileInfo] = useState({});
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState('');

  useEffect(() => {
    // Access userId from the global window object
    if (window.userId) {
      setUserId(window.userId);
    }
  }, []);

  useEffect(() => {
    async function fetchProfileData() {
      try {
        const response = await fetch(`/api/profile/${userId}`);
        const data = await response.json();
        setProfileInfo(data); // Store the fetched profile data
      } catch (error) {
        console.error('Error fetching profile data:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchProfileData();
  }, [userId]);

  if (loading) {
    return <div>Loading...</div>;
  }

  // Define how you want to display the fields
  const profileFields = [
    { label: 'Full Name', value: `${profileInfo.firstName} ${profileInfo.lastName}` },
    { label: 'Email Address', value: profileInfo.email },
    { label: 'City', value: profileInfo.city },
    { label: 'Date of Birth', value: profileInfo.dob },
    { label: 'Website', value: profileInfo.website },
    { label: 'Facebook', value: profileInfo.facebook },
    { label: 'Twitter', value: profileInfo.twitterX },
    { label: 'Instagram', value: profileInfo.instagram },
    { label: 'LinkedIn', value: profileInfo.linkedin },
    { label: 'About', value: profileInfo.about },
    { label: 'Country', value: profileInfo.country },
    { label: 'Student Email', value: profileInfo.studentEmail }
  ];

  return (
    <main className="px-4 py-16 sm:px-6 lg:flex-auto lg:px-0 lg:py-20">
      <div className="mx-auto max-w-2xl space-y-16 sm:space-y-20 lg:mx-0 lg:max-w-none">
        <div>
          <h2 className="text-base font-semibold leading-7 text-gray-900">Profile</h2>
          <p className="mt-1 text-sm leading-6 text-gray-500">
            This information will be displayed publicly so be careful what you share.
          </p>

          <dl className="mt-6 space-y-6 divide-y divide-gray-100 border-t border-gray-200 text-sm leading-6">
            {profileFields.map((info, index) => (
              <div key={index} className="pt-6 sm:flex">
                <dt className="font-medium text-gray-900 sm:w-64 sm:flex-none sm:pr-6">{info.label}</dt>
                <dd className="mt-1 flex justify-between gap-x-6 sm:mt-0 sm:flex-auto">
                  <div className="text-gray-900">{info.value || 'Not Provided'}</div>
                  <button type="button" className="font-semibold text-indigo-600 hover:text-indigo-500">
                    Update
                  </button>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </main>
  );
}
