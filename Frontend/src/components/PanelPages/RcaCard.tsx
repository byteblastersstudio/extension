import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';


interface RcaCardProps {
  rca: string;
}

const RcaCard: React.FC<RcaCardProps> = ({ rca }) => (
  <div className=" p-2 rounded-lg text-white shadow-md flex flex-col items-start gap-1  group relative">
       <div className="flex  mb-2  w-full">
              <h1 className="text-xl text-start font-semibold mb-2">RCA Report</h1>
      </div>   
       <div
      className="text-gray-200 p-1 rounded-xl flex flex-col break-words"
      style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}
    >
<ReactMarkdown
  remarkPlugins={[remarkGfm]}
  components={{
    p: ({ node, className, children, ...props }) => (
      <p
        {...props}
        className={` text-gray-200 ml-2 ${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </p>
    ),

    /* List items */
   li: ({ node, className, children, ...props }) => (
      <li
        {...props}
        className={`ml-2 list-disc list-outside  ${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </li>
    ),

    /* Headings */
   h1: ({ node, className, children, ...props }) => (
      <h1
        {...props}
        className="text-2xl mt-3 mb-3 font-bold leading-snug"
        style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h1>
    ),
    h2: ({ node, className, children, ...props }) => (
      <h2
        {...props}
        className = "text-xl mt-3 mb-3 font-bold leading-snug"
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h2>
    ),
    h3: ({ node, className, children, ...props }) => (
      <h3
        {...props}
         className={`
         text-lg mt-3 mb-3 leading-snug
         ${className ?? ''}
       `}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h3>
    ),
    h4: ({ node, className, children, ...props }) => (
      <h4
        {...props}
        className="mt-3 mb-3 text-lg"
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h4>
    ),
    h5: ({ node, className, children, ...props }) => (
      <h5
        {...props}
        className="mt-3 mb-3 text-[16px]"
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h5>
    ),
    h6: ({ node, className, children, ...props }) => (
      <h6
        {...props}
         className="mt-3 mb-3 text-[14px]"
        style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h6>
    ),

    /* Italics */
    em: ({ node, className, children, ...props }) => (
      <em
        {...props}
        className={` ${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </em>
    ),

    /* Bold */
    strong: ({ node, className, children, ...props }) => (
      <strong
        {...props}
        className={` ${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </strong>
    ),

    /* Links */
    a: ({ node, className, children, ...props }) => (
      <a
        {...props}
        className=""
        target="_blank"
        rel="noopener noreferrer"
        style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </a>
    ),

    /* Inline and Block Code */
    code: ({ inline , node, className, children, ...props }:any) => {

      const isInline = node?.position?.start.line === node?.position?.end.line;
    
  if (isInline) {
    return (
      <code
        {...props}
        className={`bg-gray-700 text-gray-100 rounded break-words font-mono px-1 py-0.5 ${className ?? ''}`}
      >
        {children}
      </code>
    );
  }

  return (
    <pre
      className="overflow-x-auto whitespace-pre-wrap bg-gray-800 text-gray-200 rounded-md p-4 mt-2 mb-2"
      style={{
        fontFamily:
          "Source Code Pro, Menlo, Monaco, Consolas, 'Courier New', monospace",
      }}
    >
      <code className={`font-mono ${className ?? ''}`}>{children}</code>
    </pre>
  );
},

    /* Tables */
    table: ({ node, className, children, ...props }) => (
      <div className="overflow-x-auto ">
        <table {...props} className="w-full border-collapse" style={{ fontFamily: 'Poppins, sans-serif' }}>
          {children}
        </table>
      </div>
    ),
    th: ({ node, className, children, ...props }) => (
      <th
        {...props}
        className="text-left "
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </th>
    ),
    td: ({ node, className, children, ...props }) => (
      <td
        {...props}
        className=" "
style={{ fontFamily: 'Poppins, sans-serif' }}      >
        {children}
      </td>
    ),

    /* Unordered List */
  ul: ({ node, className, children, ...props }) => (
      <ul
        {...props}
        className={`list-disc list-outside  ${className ?? ''}`}
style={{ fontFamily: 'Poppins, sans-serif' }}      >
        {children}
      </ul>
    ),

    /* Ordered List */
    ol: ({ node, className, children, ...props }) => (
      <ol
        className="list-decimal list-inside "
style={{ fontFamily: 'Poppins, sans-serif' }}        {...props}
      >
        {children}
      </ol>
    ),

    /* Blockquote */
    blockquote: ({ node, className, children, ...props }) => (
      <blockquote
        {...props}
        className="  text-gray-400"
style={{ fontFamily: 'Poppins, sans-serif' }}      >
        {children}
      </blockquote>
    ),

  }}
>
  {rca}
</ReactMarkdown>
    </div>
  </div>
);

export default RcaCard;

