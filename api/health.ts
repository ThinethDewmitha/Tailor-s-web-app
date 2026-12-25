type ApiReq = { method?: string };
type ApiRes = {
  status: (code: number) => ApiRes;
  json: (data: unknown) => void;
};

export default function handler(_req: ApiReq, res: ApiRes) {
  res.status(200).json({ ok: true, brand: 'Sugandhi Tailors' });
}
