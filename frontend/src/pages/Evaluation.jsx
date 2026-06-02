import { useEffect, useState } from 'react';
import { BarChart3, DatabaseZap, Loader2, Rocket, Target, UploadCloud } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';

const defaultCases = JSON.stringify([
  {
    id: 'EV-001',
    question: 'What policy or fact should be answered from your uploaded document?',
    expectedSourceIds: ['exact-uploaded-file-name.pdf'],
    expectedKeywords: ['important phrase', 'required term']
  }
], null, 2);

const Metric = ({ icon: Icon, label, value }) => (
  <div className="rounded-lg border border-white/10 bg-black/30 p-4 min-h-[112px]">
    <div className="flex items-center gap-2 text-muted-foreground text-sm mb-3">
      <Icon size={16} />
      <span>{label}</span>
    </div>
    <div className="text-3xl font-semibold text-white">{value}</div>
  </div>
);

const Evaluation = () => {
  const [domain, setDomain] = useState('education');
  const [casesText, setCasesText] = useState(defaultCases);
  const [sampleCases, setSampleCases] = useState([]);
  const [summary, setSummary] = useState(null);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    api.get('/evaluation/corpus')
      .then((response) => {
        if (isMounted) {
          setSummary(response.data);
          const cases = response.data.backendCorpus?.sampleEvaluationCases || [];
          if (cases.length > 0) {
            setSampleCases(cases);
            setCasesText(JSON.stringify(cases.filter((item) => item.domain === 'education'), null, 2));
          }
        }
      })
      .catch((error) => {
        if (isMounted) {
          setMessage(error.response?.data?.error || error.message);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const runEvaluation = async () => {
    setStatus('evaluating');
    setMessage('');

    try {
      const cases = JSON.parse(casesText);
      const response = await api.post('/evaluation/run', {
        domain,
        topK: 5,
        includeAnswers: true,
        cases,
      });
      setResult(response.data);
    } catch (error) {
      setMessage(error.response?.data?.error || error.message);
    } finally {
      setStatus('idle');
    }
  };

  const loadBackendDocs = async () => {
    setStatus('loading-docs');
    setMessage('');

    try {
      const response = await api.post('/evaluation/seed-backend-docs', { domain });
      setMessage(`Loaded ${response.data.data.seeded} backend documents for ${domain}.`);
    } catch (error) {
      setMessage(error.response?.data?.error || error.message);
    } finally {
      setStatus('idle');
    }
  };

  const percent = (value) => `${Math.round((value || 0) * 100)}%`;
  const isBusy = status !== 'idle';

  return (
    <div className="p-6 md:p-8 h-full overflow-auto">
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold mb-2">RAG Evaluation</h1>
          <p className="text-muted-foreground max-w-3xl">
            Upload at least 50 education documents, then evaluate retrieval accuracy and answer quality with education-focused test cases.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={loadBackendDocs}
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15 disabled:opacity-50"
          >
            {status === 'loading-docs' ? <Loader2 size={16} className="animate-spin" /> : <DatabaseZap size={16} />}
            <span>Load Backend Docs</span>
          </button>
          <button
            type="button"
            onClick={runEvaluation}
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {status === 'evaluating' ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />}
            <span>Run Evaluation</span>
          </button>
        </div>
      </motion.div>

      {message && (
        <div className="mb-5 rounded-lg border border-white/10 bg-black/30 px-4 py-3 text-sm text-muted-foreground">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Metric icon={UploadCloud} label="Backend Source Docs" value={summary?.backendCorpus?.sourceDocuments ?? 50} />
        <Metric icon={Target} label="Evaluation Mode" value="Custom" />
        <Metric icon={BarChart3} label="Selected Domain" value={domain} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4 mb-6">
        <div className="rounded-lg border border-white/10 bg-black/30 p-4">
          <label className="block text-sm font-medium text-white mb-2" htmlFor="eval-domain">
            Domain
          </label>
          <select
            id="eval-domain"
            value={domain}
            onChange={(event) => {
              const nextDomain = event.target.value;
              setDomain(nextDomain);
              if (sampleCases.length > 0) {
                const cases = nextDomain === 'education'
                  ? sampleCases.filter((item) => item.domain === nextDomain)
                  : sampleCases;
                setCasesText(JSON.stringify(cases, null, 2));
              }
            }}
            className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="education">Education</option>
          </select>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Expected source IDs should match uploaded file names exactly.
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-black/30 p-4">
          <label className="block text-sm font-medium text-white mb-2" htmlFor="eval-cases">
            Evaluation Cases JSON
          </label>
          <textarea
            id="eval-cases"
            value={casesText}
            onChange={(event) => setCasesText(event.target.value)}
            className="h-64 w-full rounded-lg border border-white/10 bg-background p-3 font-mono text-xs text-white focus:outline-none focus:ring-2 focus:ring-primary"
            spellCheck="false"
          />
        </div>
      </div>

      {result && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Metric icon={Target} label="Retrieval Accuracy @5" value={percent(result.metrics.retrievalAccuracyAtK)} />
            <Metric icon={BarChart3} label="Mean Reciprocal Rank" value={result.metrics.meanReciprocalRank.toFixed(2)} />
            <Metric icon={BarChart3} label="Answer Quality" value={percent(result.metrics.answerQuality)} />
          </div>

          <div className="rounded-lg border border-white/10 bg-card/60 overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-[96px_1fr_120px_120px] gap-3 px-4 py-3 text-xs uppercase tracking-wider text-muted-foreground border-b border-white/10">
              <span>Case</span>
              <span>Question</span>
              <span>Retrieval</span>
              <span>Quality</span>
            </div>
            <div className="divide-y divide-white/10">
              {result.cases.map((item) => (
                <div key={item.id} className="grid grid-cols-1 md:grid-cols-[96px_1fr_120px_120px] gap-3 px-4 py-3 text-sm">
                  <span className="font-mono text-muted-foreground">{item.id}</span>
                  <div>
                    <p className="text-white">{item.question}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Expected {item.expectedSourceIds.join(', ')}; retrieved {item.retrieval.retrievedSourceIds.slice(0, 3).join(', ') || 'none'}
                    </p>
                  </div>
                  <span className={item.retrieval.hit ? 'text-green-400' : 'text-red-300'}>
                    {item.retrieval.hit ? `Hit #${item.retrieval.rank}` : 'Miss'}
                  </span>
                  <span className="text-primary">{percent(item.quality.score)}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Evaluation;
