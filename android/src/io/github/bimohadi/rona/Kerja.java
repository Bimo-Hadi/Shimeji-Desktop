package io.github.bimohadi.rona;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Membaca GitHub berkala walaupun Rona sedang tidak tampil. */
public final class Kerja extends JobService {
    @Override public boolean onStartJob(JobParameters p) { Pengingat.siapkanKanal(this); Pengingat.segar(this, () -> Ucapan.siapkanLalu(this, () -> jobFinished(p, false))); return true; }
    @Override public boolean onStopJob(JobParameters p) { return true; }
}
