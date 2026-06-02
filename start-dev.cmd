@echo off
setlocal

pushd "%~dp0"

start "RAG Backend" cmd /k "cd /d backend && npm.cmd run dev"
start "RAG Frontend" cmd /k "cd /d frontend && npm.cmd run dev"

echo Backend:  http://localhost:5000/api/health
echo Frontend: http://localhost:5173

popd
