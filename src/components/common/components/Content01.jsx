import React, { useState, useRef, useEffect } from 'react';
import { PlusIcon } from '@heroicons/react/20/solid';

const content01 = {
  title: "Our mission",
  paragraphs: [
    "Aliquet nec orci mattis amet quisque ullamcorper neque, nibh sem. At arcu, sit dui mi, nibh dui, diameget aliquam. Quisque id at vitae feugiat egestas ac. Diam nulla orci at in viverra scelerisque eget. Eleifend egestas fringilla sapien."
  ],
  stats: [
    { label: 'Transactions every 24 hours', value: '44 million' }
  ]
};

function AutoResizeTextarea({ value, onChange }) {
  const textareaRef = useRef(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      rows="1"
      value={value}
      onChange={onChange}
      style={{ overflow: 'hidden' }}
      className="w-full text-xl leading-8 text-gray-600 border p-2 rounded resize-none"
    />
  );
}

export default function Example({ edit, show, sendDataToParent }) {
  const [title, setTitle] = useState(content01.title);
  const [text, setText] = useState(content01.paragraphs);
  const [stats, setStats] = useState(content01.stats);

  const sendUpdatedData = () => {
    const updatedData = {
      title,
      paragraphs: text,
      stats,
    };

    sendDataToParent({ Content01: updatedData});
  };

  useEffect(() => {
    sendUpdatedData();
  }, []);



  const handleTitleChange = (e) => {
    setTitle(e.target.value);
    sendUpdatedData();
  };



  const handleParagraphChange = (index, value) => {
    const updatedParagraphs = [...text];
    updatedParagraphs[index] = value;
    setText(updatedParagraphs);
    sendUpdatedData();
  };

  const addNewParagraph = () => {
    setText([...text, '']);
  };



  const handleStatChange = (index, key, value) => {
    const updatedStats = [...stats];
    updatedStats[index][key] = value;
    setStats(updatedStats);
    sendUpdatedData();
  };

  const addNewStat = () => {
    setStats([...stats, { label: '', value: '' }]);
  };



  return (
    <div className={show ? "mx-auto -mt-12 max-w-7xl px-6 sm:mt-0 lg:px-8 xl:-mt-8" : "mx-auto -mt-12 max-w-7xl px-6 sm:mt-0 lg:px-8 xl:-mt-8 hidden"}>
      <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-none">
        {edit ? (
          <input
            type="text"
            value={title}
            className="w-full text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl"
            onChange={handleTitleChange}
          />
        ) : (
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">{title}</h2>
        )}

        <div className="mt-6 flex flex-col gap-x-8 gap-y-20 lg:flex-row">
          <div className="lg:w-full lg:max-w-2xl lg:flex-auto">
            <div className="mt-10 max-w-xl text-base leading-7 text-gray-700">
              {edit ? (
                text.map((paragraph, index) => (
                  <AutoResizeTextarea
                    key={index}
                    value={paragraph}
                    onChange={(e) => handleParagraphChange(index, e.target.value)}
                  />
                ))
              ) : (
                text.map((paragraph, index) => (
                  <p key={index} className="text-xl leading-8 text-gray-600">{paragraph}</p>
                ))
              )}
            </div>

            {edit && (
              <div className="mt-4 flex justify-center">
                <button
                  onClick={addNewParagraph}
                  className="flex items-center text-blue-500 hover:text-blue-700"
                >
                  <PlusIcon aria-hidden="true" className="h-5 w-5 text-gray-500 mr-2" />
                  Add paragraph
                </button>
              </div>
            )}
          </div>

          <div className="flex-col lg:flex lg:flex-auto">
            <dl className="w-64 space-y-8 xl:w-80">
              {stats.map((stat, index) => (
                <div key={index} className="flex flex-col-reverse gap-y-4">
                  {edit ? (
                    <div>
                      <input
                        type="text"
                        value={stat.label}
                        className="w-full text-base leading-7 text-gray-600"
                        onChange={(e) => handleStatChange(index, 'label', e.target.value)}
                      />
                      <input
                        type="text"
                        value={stat.value}
                        className="w-full text-5xl font-semibold tracking-tight text-gray-900"
                        onChange={(e) => handleStatChange(index, 'value', e.target.value)}
                      />
                    </div>
                  ) : (
                    <div>
                      <dt className="text-base leading-7 text-gray-600">{stat.label}</dt>
                      <dd className="text-5xl font-semibold tracking-tight text-gray-900">{stat.value}</dd>
                    </div>
                  )}
                </div>
              ))}
            </dl>

            {edit && (
              <div className="mt-4 flex justify-center">
                <button
                  onClick={addNewStat}
                  className="flex items-center text-blue-500 hover:text-blue-700"
                >
                  <PlusIcon aria-hidden="true" className="h-5 w-5 text-gray-500 mr-2" />
                  Add stat
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
