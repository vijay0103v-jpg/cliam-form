/**
 * helpContent.js
 * User Manual content for each page in the Claimora app.
 * Each page has: title, intro, steps[], and faq[].
 */

export const helpContent = {
  trips: {
    en: {
      title: "Trip Tracker — Help",
      intro: "Use this page to log your business trips and automatically calculate travel distance and costs.",
      steps: [
        { step: 1, title: "Auto Route Calculator", body: "Go to the 'Auto Route' tab. Enter a Start address and Destination address. Click 'Calculate Route' to see distance options on the map." },
        { step: 2, title: "Select a Route", body: "Multiple route options are shown. Click a route card to select it. The map will highlight the chosen path." },
        { step: 3, title: "Save the Trip", body: "Fill in Purpose, Date, and Vehicle Type. Click 'Save Trip' to store the record." },
        { step: 4, title: "Outstation Trips", body: "Switch to the 'Outstation' tab for multi-day trips. Enter start and end dates, and fill in daily food & hotel costs." },
        { step: 5, title: "Upload Bills", body: "In Outstation mode, drag-and-drop or click to upload bill photos/PDFs as proof." },
        { step: 6, title: "View History", body: "Switch to the 'History' tab to see all your past trips, expand them to view route maps and daily cost breakdowns." },
      ],
      faq: [
        { q: "Why is the map not loading?", a: "Ensure you have an internet connection. The map uses OpenStreetMap data." },
        { q: "Can I edit a saved trip?", a: "Currently trips can be deleted and re-entered. Editing will be added soon." },
        { q: "How is distance calculated?", a: "Distance is calculated using OSRM routing engine, which uses actual road paths." },
      ]
    },
    hi: {
      title: "यात्रा ट्रैकर — सहायता",
      intro: "इस पेज का उपयोग अपनी व्यावसायिक यात्राओं को लॉग करने और यात्रा दूरी और लागत की स्वचालित गणना करने के लिए करें।",
      steps: [
        { step: 1, title: "ऑटो रूट कैलकुलेटर", body: "'ऑटो रूट' टैब पर जाएं। प्रारंभ पता और गंतव्य पता दर्ज करें। मानचित्र पर दूरी विकल्प देखने के लिए 'रूट कैलकुलेट करें' पर क्लिक करें।" },
        { step: 2, title: "रूट चुनें", body: "कई रूट विकल्प दिखाए जाते हैं। रूट कार्ड पर क्लिक करके उसे चुनें।" },
        { step: 3, title: "यात्रा सहेजें", body: "उद्देश्य, तारीख और वाहन प्रकार भरें। रिकॉर्ड स्टोर करने के लिए 'यात्रा सहेजें' पर क्लिक करें।" },
        { step: 4, title: "आउटस्टेशन यात्राएं", body: "बहु-दिवसीय यात्राओं के लिए 'आउटस्टेशन' टैब पर जाएं। प्रारंभ और समाप्ति तिथि दर्ज करें और दैनिक भोजन और होटल लागत भरें।" },
        { step: 5, title: "बिल अपलोड करें", body: "आउटस्टेशन मोड में, बिल फ़ोटो/पीडीएफ अपलोड करने के लिए खींचें और छोड़ें।" },
        { step: 6, title: "इतिहास देखें", body: "'इतिहास' टैब पर जाकर अपनी सभी पिछली यात्राएं देखें।" },
      ],
      faq: [
        { q: "मानचित्र लोड क्यों नहीं हो रहा?", a: "सुनिश्चित करें कि आपके पास इंटरनेट कनेक्शन है।" },
        { q: "क्या मैं सहेजी गई यात्रा संपादित कर सकता हूं?", a: "वर्तमान में यात्राओं को हटाया और फिर से दर्ज किया जा सकता है।" },
        { q: "दूरी की गणना कैसे होती है?", a: "OSRM रूटिंग इंजन का उपयोग करके वास्तविक सड़क मार्गों के आधार पर दूरी की गणना की जाती है।" },
      ]
    }
  },

  expenses: {
    en: {
      title: "Expenses — Help",
      intro: "Record daily business expenses like meals, stationery, internet, and more.",
      steps: [
        { step: 1, title: "Add a New Expense", body: "Fill in the expense category, amount, date, and description. Attach a receipt photo by clicking the camera icon." },
        { step: 2, title: "Receipt OCR", body: "Upload a photo of your bill. The system will try to auto-detect the amount from the image." },
        { step: 3, title: "View Expense History", body: "All your expenses appear in the list below. You can filter by category or date range." },
        { step: 4, title: "Include in a Claim", body: "Expenses are automatically included when you create a new Claim from the Claims page." },
      ],
      faq: [
        { q: "Can I delete an expense?", a: "Yes, swipe or click the delete icon on any expense card." },
        { q: "What categories are available?", a: "Meals, Transport, Stationery, Internet, Accommodation, Miscellaneous." },
        { q: "Is the receipt required?", a: "It is highly recommended for easier approval by your admin." },
      ]
    },
    hi: {
      title: "खर्च — सहायता",
      intro: "भोजन, स्टेशनरी, इंटरनेट और अन्य जैसे दैनिक व्यावसायिक खर्च रिकॉर्ड करें।",
      steps: [
        { step: 1, title: "नया खर्च जोड़ें", body: "खर्च श्रेणी, राशि, तारीख और विवरण भरें। रसीद फ़ोटो संलग्न करें।" },
        { step: 2, title: "रसीद OCR", body: "अपने बिल की फ़ोटो अपलोड करें। सिस्टम छवि से राशि को स्वचालित रूप से पहचानने की कोशिश करेगा।" },
        { step: 3, title: "खर्च इतिहास देखें", body: "आपके सभी खर्च नीचे सूची में दिखाई देते हैं।" },
        { step: 4, title: "क्लेम में शामिल करें", body: "क्लेम पेज से नया क्लेम बनाते समय खर्च स्वतः शामिल हो जाते हैं।" },
      ],
      faq: [
        { q: "क्या मैं खर्च हटा सकता हूं?", a: "हां, किसी भी खर्च कार्ड पर डिलीट आइकन क्लिक करें।" },
        { q: "कौन सी श्रेणियां उपलब्ध हैं?", a: "भोजन, परिवहन, स्टेशनरी, इंटरनेट, आवास, विविध।" },
        { q: "क्या रसीद जरूरी है?", a: "यह आपके एडमिन द्वारा आसान अनुमोदन के लिए अत्यधिक अनुशंसित है।" },
      ]
    }
  },

  claims: {
    en: {
      title: "Claims — Help",
      intro: "Bundle your trips and expenses into a single reimbursement claim and submit it for approval.",
      steps: [
        { step: 1, title: "Create a Claim", body: "Click 'New Claim'. Select a date range and the system will automatically include trips and expenses within that period." },
        { step: 2, title: "Review & Submit", body: "Review the total amount, trip list, and expense list. Add a note if needed. Click 'Submit Claim'." },
        { step: 3, title: "Track Status", body: "Claims appear in the 'My Claims' section. Status changes from Pending → Approved → Paid as the admin processes it." },
        { step: 4, title: "Payment Confirmation", body: "When your claim is marked as 'Paid', the status badge turns green and shows the reimbursement date." },
        { step: 5, title: "Exception Requests", body: "If your claim exceeds a policy limit, you can submit an Exception Request explaining the reason." },
      ],
      faq: [
        { q: "Can I cancel a submitted claim?", a: "Yes, only while it is in 'Pending' status. Click the trash icon on the claim card." },
        { q: "What happens if my claim is rejected?", a: "The expenses are returned to pending. You can modify and resubmit." },
        { q: "How will I know when my claim is paid?", a: "You will receive an email notification and the badge on the claim will show 'Paid' with the date." },
      ]
    },
    hi: {
      title: "क्लेम — सहायता",
      intro: "अपनी यात्राओं और खर्चों को एकल प्रतिपूर्ति क्लेम में बंडल करें और अनुमोदन के लिए जमा करें।",
      steps: [
        { step: 1, title: "क्लेम बनाएं", body: "'नया क्लेम' पर क्लिक करें। एक तारीख सीमा चुनें और सिस्टम उस अवधि में यात्राओं और खर्चों को स्वचालित रूप से शामिल करेगा।" },
        { step: 2, title: "समीक्षा और जमा करें", body: "कुल राशि, यात्रा सूची और खर्च सूची की समीक्षा करें। 'क्लेम जमा करें' पर क्लिक करें।" },
        { step: 3, title: "स्थिति ट्रैक करें", body: "क्लेम 'मेरे क्लेम' अनुभाग में दिखाई देते हैं। स्थिति Pending → Approved → Paid में बदलती है।" },
        { step: 4, title: "भुगतान पुष्टि", body: "जब आपका क्लेम 'Paid' के रूप में चिह्नित हो जाता है, तो स्थिति बैज हरा हो जाता है।" },
        { step: 5, title: "अपवाद अनुरोध", body: "यदि आपका क्लेम नीति सीमा से अधिक है, तो आप कारण बताते हुए अपवाद अनुरोध जमा कर सकते हैं।" },
      ],
      faq: [
        { q: "क्या मैं जमा किया गया क्लेम रद्द कर सकता हूं?", a: "हां, केवल 'Pending' स्थिति में। क्लेम कार्ड पर ट्रैश आइकन क्लिक करें।" },
        { q: "अगर मेरा क्लेम अस्वीकार हो जाए तो क्या होगा?", a: "खर्च pending में वापस आ जाते हैं। आप संशोधित करके दोबारा जमा कर सकते हैं।" },
        { q: "मुझे कैसे पता चलेगा कि मेरा क्लेम paid हो गया?", a: "आपको ईमेल नोटिफिकेशन मिलेगा और क्लेम पर बैज 'Paid' दिखाएगा।" },
      ]
    }
  },

  analytics: {
    en: {
      title: "Insights & Analytics — Help",
      intro: "View your spending trends, category breakdowns, and team analytics (admin only).",
      steps: [
        { step: 1, title: "Personal vs Team View", body: "Admins can toggle between 'Personal' and 'Team' views. Personal shows your own data; Team shows all employees." },
        { step: 2, title: "KPI Cards", body: "The top cards show Total Spent, Average Claim, Approved Claims, and Pending Claims at a glance." },
        { step: 3, title: "Category Breakdown", body: "The pie chart shows how your spending is distributed across categories like trips, food, and miscellaneous expenses." },
        { step: 4, title: "Monthly Trends", body: "The area chart shows spending over time by month." },
      ],
      faq: [
        { q: "Why does the chart show no data?", a: "Ensure you have submitted at least one approved claim. Rejected claims are excluded." },
        { q: "Can I export this data?", a: "CSV export is available from the Admin Dashboard under the claims view." },
      ]
    },
    hi: {
      title: "विश्लेषण — सहायता",
      intro: "अपने खर्च के रुझान, श्रेणी विवरण और टीम विश्लेषण देखें।",
      steps: [
        { step: 1, title: "व्यक्तिगत बनाम टीम दृश्य", body: "एडमिन 'Personal' और 'Team' दृश्यों के बीच टॉगल कर सकते हैं।" },
        { step: 2, title: "KPI कार्ड", body: "शीर्ष कार्ड कुल खर्च, औसत क्लेम, स्वीकृत क्लेम और लंबित क्लेम दिखाते हैं।" },
        { step: 3, title: "श्रेणी विवरण", body: "पाई चार्ट दिखाता है कि आपका खर्च यात्राओं, भोजन आदि में कैसे वितरित है।" },
        { step: 4, title: "मासिक रुझान", body: "एरिया चार्ट महीने के अनुसार समय के साथ खर्च दिखाता है।" },
      ],
      faq: [
        { q: "चार्ट में कोई डेटा क्यों नहीं है?", a: "सुनिश्चित करें कि आपने कम से कम एक स्वीकृत क्लेम जमा किया है।" },
        { q: "क्या मैं यह डेटा निर्यात कर सकता हूं?", a: "CSV निर्यात एडमिन डैशबोर्ड से उपलब्ध है।" },
      ]
    }
  },

  admin: {
    en: {
      title: "Admin Dashboard — Help",
      intro: "Review, approve, reject, and manage all employee claims and user accounts.",
      steps: [
        { step: 1, title: "Reviewing Claims", body: "Navigate between Pending, Approved, Paid, and Rejected tabs to filter claims by status." },
        { step: 2, title: "Approve or Reject", body: "Click a claim card to expand it. Use the Approve / Reject buttons at the bottom. You can add a remark for rejected claims." },
        { step: 3, title: "Mark as Paid", body: "Once a claim is approved, switch to the Approved tab and click 'Mark as Paid' to confirm reimbursement." },
        { step: 4, title: "User Management", body: "Go to the 'Users' tab to set per-km rates, food limits, and roles for each employee." },
        { step: 5, title: "Exception Requests", body: "Go to the 'Exceptions' tab to see special approval requests for claims that exceed policy limits." },
        { step: 6, title: "Insights", body: "Click 'View Insights' to see team-wide spending analytics and top spenders." },
      ],
      faq: [
        { q: "Can I undo an approval?", a: "No, but you can reject an approved claim before marking it as paid." },
        { q: "How do I change an employee's rate per km?", a: "Go to Users tab → click the edit icon next to the employee → update 'Rate per Km'." },
        { q: "What is an Exception Request?", a: "It is a request by an employee to exceed their normal spending limit for a specific trip." },
      ]
    },
    hi: {
      title: "एडमिन डैशबोर्ड — सहायता",
      intro: "सभी कर्मचारी क्लेम और उपयोगकर्ता खातों की समीक्षा, अनुमोदन, अस्वीकृति और प्रबंधन करें।",
      steps: [
        { step: 1, title: "क्लेम की समीक्षा", body: "Pending, Approved, Paid और Rejected टैब के बीच नेविगेट करें।" },
        { step: 2, title: "स्वीकृत या अस्वीकृत करें", body: "क्लेम कार्ड पर क्लिक करें। नीचे Approve / Reject बटन का उपयोग करें।" },
        { step: 3, title: "Paid के रूप में चिह्नित करें", body: "एक बार क्लेम approved होने पर, 'Mark as Paid' पर क्लिक करें।" },
        { step: 4, title: "उपयोगकर्ता प्रबंधन", body: "प्रत्येक कर्मचारी के लिए प्रति-km दर, भोजन सीमा और भूमिकाएं सेट करने के लिए 'Users' टैब पर जाएं।" },
        { step: 5, title: "अपवाद अनुरोध", body: "नीति सीमाओं से अधिक क्लेम के लिए विशेष अनुरोध देखने के लिए 'Exceptions' टैब पर जाएं।" },
        { step: 6, title: "विश्लेषण", body: "टीम-वाइड खर्च विश्लेषण देखने के लिए 'View Insights' पर क्लिक करें।" },
      ],
      faq: [
        { q: "क्या मैं अनुमोदन पूर्ववत कर सकता हूं?", a: "नहीं, लेकिन paid के रूप में चिह्नित करने से पहले आप approved क्लेम को अस्वीकार कर सकते हैं।" },
        { q: "कर्मचारी की प्रति-km दर कैसे बदलें?", a: "Users टैब → कर्मचारी के बगल में संपादन आइकन क्लिक करें → 'Rate per Km' अपडेट करें।" },
        { q: "Exception Request क्या है?", a: "यह एक कर्मचारी का अनुरोध है कि किसी विशेष यात्रा के लिए उनकी सामान्य खर्च सीमा से अधिक जाने की अनुमति दी जाए।" },
      ]
    }
  },

  profile: {
    en: {
      title: "Profile — Help",
      intro: "Manage your account details, theme preference, and language settings.",
      steps: [
        { step: 1, title: "Edit Profile", body: "Click the 'Edit' button to update your name, Employee ID, and Department." },
        { step: 2, title: "Change Theme", body: "Use the theme selector to switch between Light, Dark, Blue, and Corporate themes." },
        { step: 3, title: "Change Language", body: "Toggle between English and Hindi using the language selector." },
        { step: 4, title: "Reset Password", body: "Click 'Change Password' to receive a reset link on your registered email." },
        { step: 5, title: "Sign Out", body: "Click the 'Sign Out' button at the bottom to securely log out." },
      ],
      faq: [
        { q: "Can I change my email address?", a: "Email changes require admin assistance. Please contact your system administrator." },
        { q: "How long is my session?", a: "Sessions expire after 30 minutes of inactivity for security." },
      ]
    },
    hi: {
      title: "प्रोफ़ाइल — सहायता",
      intro: "अपने खाते के विवरण, थीम प्राथमिकता और भाषा सेटिंग प्रबंधित करें।",
      steps: [
        { step: 1, title: "प्रोफ़ाइल संपादित करें", body: "अपना नाम, कर्मचारी ID और विभाग अपडेट करने के लिए 'Edit' बटन पर क्लिक करें।" },
        { step: 2, title: "थीम बदलें", body: "Light, Dark, Blue और Corporate थीम के बीच स्विच करने के लिए थीम सेलेक्टर का उपयोग करें।" },
        { step: 3, title: "भाषा बदलें", body: "भाषा सेलेक्टर का उपयोग करके अंग्रेजी और हिंदी के बीच टॉगल करें।" },
        { step: 4, title: "पासवर्ड रीसेट करें", body: "अपने पंजीकृत ईमेल पर रीसेट लिंक प्राप्त करने के लिए 'Change Password' पर क्लिक करें।" },
        { step: 5, title: "साइन आउट", body: "सुरक्षित रूप से लॉग आउट करने के लिए नीचे 'Sign Out' बटन पर क्लिक करें।" },
      ],
      faq: [
        { q: "क्या मैं अपना ईमेल पता बदल सकता हूं?", a: "ईमेल परिवर्तन के लिए एडमिन सहायता की आवश्यकता होती है।" },
        { q: "मेरा सत्र कितने समय तक चलता है?", a: "सुरक्षा के लिए 30 मिनट की निष्क्रियता के बाद सत्र समाप्त हो जाते हैं।" },
      ]
    }
  },
};
