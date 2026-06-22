import { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import { TransformationGraphic } from './components/transformation-graphic';
import { ConnectionGraphic } from './components/connection-graphic';
import { ChecklistGraphic } from './components/checklist-graphic';
import { QuestionMarkGraphic } from './components/question-mark-graphic';
import { ClosingGraphic } from './components/closing-graphic';

export default function Component() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: '#f5f3f0' }}>
      {/* Header */}
      <header className="py-16 px-8 text-center">
        <h1 
          className="text-5xl md:text-6xl mb-4" 
          style={{ 
            fontFamily: "'Playfair Display', serif",
            fontStyle: 'italic',
            color: '#2d408f'
          }}
        >
          On Preservation
        </h1>
      </header>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-8 pb-24">
        {/* Paragraph 1 */}
        <Paragraph>
          The best event organizers I've worked with know the difference between documenting an event and preserving it. Preservation means the event extends its worth far past the closing session. The organizer with strategic vision wants their panel discussions packaged as a Udemy course and their keynote presentation transcribed into an entire quarter's worth of email marketing. They understand that future funding comes down to whether or not that 60 second Socials clip had crisp audio and clean transitions, or was auto-edited AI slop.
        </Paragraph>

        <AnimationSection>
          <TransformationGraphic />
        </AnimationSection>

        {/* Paragraph 2 */}
        <Paragraph>
          It's this approach to media production that has kept clients returning for nearly a decade, and the reason Cyperus never needed a website in the first place (though we're finally building one). We're in the business of preserving and dignifying the work that made the event worth attending.
        </Paragraph>

        <AnimationSection>
          <ConnectionGraphic />
        </AnimationSection>

        {/* Checklist Header */}
        <h2 
          className="text-3xl md:text-4xl mb-12 mt-16" 
          style={{ 
            fontFamily: "'Playfair Display', serif",
            fontStyle: 'italic',
            color: '#2d408f'
          }}
        >
          Make a Preservation Checklist for yourself as you create the run of show:
        </h2>

        <AnimationSection>
          <ChecklistGraphic />
        </AnimationSection>

        {/* Questions */}
        <Question>
          Is there a conversation that deserves to continue after the event in a studio, podcast, interview, or follow-up session?
        </Question>

        <QuestionDivider />

        <Question>
          Which speakers have social followers and would post a video of themselves if one were to be provided?
        </Question>

        <QuestionDivider />

        <Question>
          Is there a panel that could be turned into a miniseries podcast afterwards, wherein we record the single panel at the event, and come back another day to expand the conversation?
        </Question>

        <QuestionDivider />

        <Question>
          Is there a presentation that could become course material, internal training, onboarding, professional development, or continuing education content?
        </Question>

        <QuestionDivider />

        <Question>
          Are any sessions strong enough to become paid or gated learning material on platforms such as Udemy, a company learning portal, or a continuing education catalog?
        </Question>

        <QuestionDivider />

        <Question>
          Are there moments in the agenda where audience questions may be as valuable as the prepared remarks?
        </Question>

        <QuestionDivider />

        <Question>
          And finally: What do you wish you had asked us to preserve last time we worked together?
        </Question>

        <AnimationSection>
          <QuestionMarkGraphic />
        </AnimationSection>

        {/* Closing paragraphs */}
        <Paragraph>
          Ask what the event is worthy of becoming. Ask what would impress the institution, the board, the boss, or the people who trusted you to gather the room in the first place.
        </Paragraph>

        <Paragraph>
          Preservation, at its best, is not a backup plan. It is a gesture of taste. It dignifies the room, honors the people in it, and gives the world something better than a memory.
        </Paragraph>

        <AnimationSection>
          <ClosingGraphic />
        </AnimationSection>
      </div>
    </div>
  );
}

function Paragraph({ children }: { children: React.ReactNode }) {
  return (
    <p 
      className="mb-8 text-lg leading-relaxed"
      style={{ 
        fontFamily: "'DM Mono', monospace",
        color: '#000000'
      }}
    >
      {children}
    </p>
  );
}

function Question({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-10">
      <p 
        className="mb-3 text-lg leading-relaxed pl-6"
        style={{ 
          fontFamily: "'DM Mono', monospace",
          color: '#4e647d'
        }}
      >
        {children}
      </p>
      <textarea
        className="w-full px-6 py-4 text-base leading-relaxed resize-none rounded-none border-2 transition-all duration-300 focus:outline-none"
        style={{
          fontFamily: "'DM Mono', monospace",
          backgroundColor: 'rgba(255, 255, 255, 0.6)',
          borderColor: '#9e948b',
          color: '#000000',
          minHeight: '80px'
        }}
        placeholder="Type your answer here..."
        onFocus={(e) => {
          e.target.style.borderColor = '#2d408f';
          e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.9)';
        }}
        onBlur={(e) => {
          e.target.style.borderColor = '#9e948b';
          e.target.style.backgroundColor = 'rgba(255, 255, 255, 0.6)';
        }}
      />
    </div>
  );
}

function QuestionDivider() {
  return (
    <div className="my-8 flex justify-center">
      <motion.div
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: '#9e948b' }}
        initial={{ scale: 0, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.5 }}
      />
    </div>
  );
}

function AnimationSection({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-12 flex justify-center relative">
      {children}
    </div>
  );
}