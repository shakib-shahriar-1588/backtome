const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const CATEGORIES = [
  "Wallets and bags",
  "Phones and electronics",
  "ID cards and documents",
  "Keys",
  "Glasses",
  "Jewelry and watches",
  "Clothing and shoes",
  "Books and stationery",
  "Pets",
  "Other",
];

export const DISTRICTS = [
  "Dhaka", "Gazipur", "Narayanganj", "Narsingdi", "Manikganj", "Munshiganj", "Tangail", "Kishoreganj", "Faridpur", "Gopalganj", "Madaripur", "Rajbari", "Shariatpur",
  "Chattogram", "Cox's Bazar", "Cumilla", "Brahmanbaria", "Chandpur", "Feni", "Lakshmipur", "Noakhali", "Khagrachhari", "Rangamati", "Bandarban",
  "Rajshahi", "Bogura", "Pabna", "Sirajganj", "Natore", "Joypurhat", "Chapainawabganj", "Naogaon",
  "Khulna", "Jashore", "Satkhira", "Bagerhat", "Kushtia", "Chuadanga", "Jhenaidah", "Magura", "Meherpur", "Narail",
  "Barishal", "Patuakhali", "Bhola", "Pirojpur", "Barguna", "Jhalokathi",
  "Sylhet", "Moulvibazar", "Habiganj", "Sunamganj",
  "Rangpur", "Dinajpur", "Kurigram", "Gaibandha", "Lalmonirhat", "Nilphamari", "Panchagarh", "Thakurgaon",
  "Mymensingh", "Jamalpur", "Netrokona", "Sherpur",
];

export async function api(path, method = "GET", body) {
  const isForm = body instanceof FormData;
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
      ...(body && !isForm && { "Content-Type": "application/json" }),
    },
    body: isForm ? body : body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}